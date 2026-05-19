// ═══════════════════════════════════════════════════════════════════════════
// AURA — Ollama HTTP Client
// Low-level client for the Ollama API (chat, generate, list models, pull)
// ═══════════════════════════════════════════════════════════════════════════

export interface OllamaChatRequest {
  model: string;
  messages: { role: string; content: string }[];
  stream?: boolean;
  options?: {
    temperature?: number;
    num_predict?: number;
    top_p?: number;
    stop?: string[];
  };
}

export interface OllamaChatResponse {
  model: string;
  created_at: string;
  message?: { role: string; content: string };
  done: boolean;
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  eval_count?: number;
  eval_duration?: number;
}

export interface OllamaModelTag {
  name: string;
  modified_at: string;
  size: number;
}

export class OllamaHTTPClient {
  private baseUrl: string;

  constructor(baseUrl: string = 'http://localhost:11434') {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  // ─── Health check ─────────────────────────────────────────────

  async ping(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  // ─── Chat completion ──────────────────────────────────────────

  async chat(request: OllamaChatRequest): Promise<OllamaChatResponse> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(120000),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`Ollama API error (${response.status}): ${errBody.slice(0, 200)}`);
    }

    return response.json() as Promise<OllamaChatResponse>;
  }

  // ─── Stream chat (line-by-line SSE) ───────────────────────────

  async chatStream(
    request: OllamaChatRequest,
    onToken: (token: string) => void
  ): Promise<OllamaChatResponse> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...request, stream: true }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`Ollama stream error (${response.status}): ${errBody.slice(0, 200)}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body for streaming');

    const decoder = new TextDecoder();
    let fullContent = '';
    let finalResponse: OllamaChatResponse | null = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n').filter(Boolean);

      for (const line of lines) {
        try {
          const data = JSON.parse(line) as OllamaChatResponse;
          if (data.message?.content) {
            onToken(data.message.content);
            fullContent += data.message.content;
          }
          if (data.done) {
            finalResponse = { ...data, message: { role: 'assistant', content: fullContent } };
          }
        } catch {
          // Skip malformed JSON lines
        }
      }
    }

    return finalResponse || {
      model: request.model,
      created_at: new Date().toISOString(),
      message: { role: 'assistant', content: fullContent },
      done: true,
    };
  }

  // ─── Generate (simple completion) ─────────────────────────────

  async generate(
    model: string,
    prompt: string,
    options?: { temperature?: number; num_predict?: number }
  ): Promise<{ response: string }> {
    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        options,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`Ollama generate error (${response.status}): ${errBody.slice(0, 200)}`);
    }

    const data = await response.json() as { response: string };
    return data;
  }

  // ─── List models ──────────────────────────────────────────────

  async listModels(): Promise<OllamaModelTag[]> {
    const response = await fetch(`${this.baseUrl}/api/tags`);

    if (!response.ok) {
      throw new Error(`Failed to list models: HTTP ${response.status}`);
    }

    const data = await response.json() as { models: OllamaModelTag[] };
    return data.models || [];
  }

  // ─── Pull a model ─────────────────────────────────────────────

  async pullModel(model: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/pull`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, stream: false }),
      signal: AbortSignal.timeout(600000), // 10 min timeout for downloads
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`Failed to pull model '${model}': HTTP ${response.status}: ${errBody.slice(0, 200)}`);
    }
  }

  // ─── Embeddings ───────────────────────────────────────────────

  async embeddings(model: string, input: string | string[]): Promise<number[][]> {
    const response = await fetch(`${this.baseUrl}/api/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, input: Array.isArray(input) ? input : [input] }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`Ollama embed error (${response.status}): ${errBody.slice(0, 200)}`);
    }

    const data = await response.json() as { embeddings: number[][] };
    return data.embeddings || [];
  }

  // ─── Show model info ──────────────────────────────────────────

  async showModel(model: string): Promise<Record<string, unknown>> {
    const response = await fetch(`${this.baseUrl}/api/show`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`Failed to show model '${model}': HTTP ${response.status}: ${errBody.slice(0, 200)}`);
    }

    return response.json() as Promise<Record<string, unknown>>;
  }
}
