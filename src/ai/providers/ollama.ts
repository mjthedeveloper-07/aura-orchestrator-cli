// ═══════════════════════════════════════════════════════════════════════════
// AURA — Ollama Provider
// Supports local LLM models + cloud Ollama (groqcloud, openrouter)
// SDK-first: uses raw HTTP (Ollama has no official JS SDK)
// Fallback: same HTTP client with different endpoints
// ═══════════════════════════════════════════════════════════════════════════

import { AIRequest, AIResponse, AIModelConfig } from '../../types.js';
import { OllamaHTTPClient } from '../ollama-client.js';

// ─── Supported Models ──────────────────────────────────────────────────────

interface OllamaModelInfo {
  name: string;
  description: string;
  contextWindow: number;
  type: 'local' | 'cloud';
  endpoint: string;
}

const SUPPORTED_MODELS: Record<string, OllamaModelInfo> = {
  // Local models (via local Ollama instance)
  'llama3.2': { name: 'llama3.2', description: 'Meta Llama 3.2 (local)', contextWindow: 128000, type: 'local', endpoint: 'http://localhost:11434' },
  'llama3.1': { name: 'llama3.1', description: 'Meta Llama 3.1 (local)', contextWindow: 128000, type: 'local', endpoint: 'http://localhost:11434' },
  'mistral': { name: 'mistral', description: 'Mistral (local)', contextWindow: 32000, type: 'local', endpoint: 'http://localhost:11434' },
  'codellama': { name: 'codellama', description: 'Code Llama (local)', contextWindow: 16000, type: 'local', endpoint: 'http://localhost:11434' },
  'mixtral': { name: 'mixtral', description: 'Mixtral 8x7B (local)', contextWindow: 32000, type: 'local', endpoint: 'http://localhost:11434' },
  'phi3': { name: 'phi3', description: 'Phi-3 Mini (local)', contextWindow: 128000, type: 'local', endpoint: 'http://localhost:11434' },
  'qwen2.5': { name: 'qwen2.5', description: 'Qwen 2.5 (local)', contextWindow: 32000, type: 'local', endpoint: 'http://localhost:11434' },
  'deepseek-coder': { name: 'deepseek-coder', description: 'DeepSeek Coder V2 (local)', contextWindow: 131072, type: 'local', endpoint: 'http://localhost:11434' },
  'nomic-embed-text': { name: 'nomic-embed-text', description: 'Nomic Embed Text (local)', contextWindow: 8192, type: 'local', endpoint: 'http://localhost:11434' },

  // Newer / popular models
  'gemma4:e2b': { name: 'gemma4:e2b', description: 'Google Gemma 4 Edge (5.1B, local)', contextWindow: 131072, type: 'local', endpoint: 'http://localhost:11434' },
  'gemma4:e4b': { name: 'gemma4:e4b', description: 'Google Gemma 4 Edge Default (local)', contextWindow: 131072, type: 'local', endpoint: 'http://localhost:11434' },
  'gemma4:26b': { name: 'gemma4:26b', description: 'Google Gemma 4 MoE (26B, local)', contextWindow: 262144, type: 'local', endpoint: 'http://localhost:11434' },
  'gemma4:31b-cloud': { name: 'gemma4:31b-cloud', description: 'Google Gemma 4 Dense (31B, local)', contextWindow: 262144, type: 'local', endpoint: 'http://localhost:11434' },
  'kimi-k2.6:cloud': { name: 'kimi-k2.6:cloud', description: 'Moonshot Kimi K2.6 (local)', contextWindow: 262144, type: 'local', endpoint: 'http://localhost:11434' },
  'llama3.3': { name: 'llama3.3', description: 'Meta Llama 3.3 70B (local)', contextWindow: 131072, type: 'local', endpoint: 'http://localhost:11434' },
  'deepseek-r1': { name: 'deepseek-r1', description: 'DeepSeek R1 (local)', contextWindow: 131072, type: 'local', endpoint: 'http://localhost:11434' },
  'qwen2.5-coder': { name: 'qwen2.5-coder', description: 'Qwen 2.5 Coder (local)', contextWindow: 131072, type: 'local', endpoint: 'http://localhost:11434' },

  // Cloud Ollama endpoints (OpenRouter, GroqCloud)
  'openrouter/auto': { name: 'openrouter/auto', description: 'OpenRouter Auto (cloud)', contextWindow: 128000, type: 'cloud', endpoint: 'https://openrouter.ai/api/v1' },
  'groq/llama3-70b': { name: 'groq/llama3-70b', description: 'Groq Llama 3 70B (cloud)', contextWindow: 32000, type: 'cloud', endpoint: 'https://api.groq.com/openai/v1' },
  'groq/mixtral-8x7b': { name: 'groq/mixtral-8x7b', description: 'Groq Mixtral 8x7B (cloud)', contextWindow: 32000, type: 'cloud', endpoint: 'https://api.groq.com/openai/v1' },
};

// ─── Provider Class ────────────────────────────────────────────────────────

export class OllamaProvider {
  private client: OllamaHTTPClient;
  private baseUrl: string;
  private available: boolean = false;

  constructor() {
    this.baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
    this.client = new OllamaHTTPClient(this.baseUrl);
    this.checkAvailability();
  }

  private async checkAvailability(): Promise<void> {
    try {
      const isAlive = await this.client.ping();
      this.available = isAlive;
      if (isAlive) {
        console.log(`  ✓ [ollama] Local Ollama available at ${this.baseUrl}`);
      }
    } catch {
      this.available = false;
    }
  }

  isAvailable(): boolean {
    return this.available;
  }

  async ensureAvailable(): Promise<boolean> {
    if (this.available) return true;
    try {
      const isAlive = await this.client.ping();
      this.available = isAlive;
      if (isAlive) {
        console.log(`  ✓ [ollama] Local Ollama available at ${this.baseUrl}`);
      }
      return isAlive;
    } catch {
      this.available = false;
      return false;
    }
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  modelInfo(model: string): OllamaModelInfo | undefined {
    return SUPPORTED_MODELS[model];
  }

  listSupportedModels(): OllamaModelInfo[] {
    return Object.values(SUPPORTED_MODELS);
  }

  async listLocalModels(): Promise<string[]> {
    try {
      const tags = await this.client.listModels();
      return tags.map((t: { name: string }) => t.name);
    } catch {
      return [];
    }
  }

  // ─── Real request (HTTP-first, no SDK) ──────────────────────────

  async complete(request: AIRequest): Promise<AIResponse> {
    const startTime = Date.now();
    const modelConfig = request.config;
    const modelInfo = SUPPORTED_MODELS[modelConfig.model];

    if (!modelInfo) {
      // Unknown model — try local Ollama directly
      return this.generateLocal(modelConfig, request);
    }

    if (modelInfo.type === 'cloud') {
      return this.generateCloud(modelInfo, request);
    }

    return this.generateLocal(modelConfig, request);
  }

  // ─── Local Ollama Generation ────────────────────────────────────

  private async generateLocal(config: AIModelConfig, request: AIRequest): Promise<AIResponse> {
    const startTime = Date.now();
    const messages = request.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const body = {
      model: config.model,
      messages,
      stream: false,
      options: {
        temperature: config.temperature,
        num_predict: config.maxTokens,
      },
    };

    const data = await this.client.chat(body);

    return {
      content: data.message?.content || '',
      usage: {
        promptTokens: data.prompt_eval_count || 0,
        completionTokens: data.eval_count || 0,
        totalTokens: (data.prompt_eval_count || 0) + (data.eval_count || 0),
      },
      model: config.model,
      latency: Date.now() - startTime,
    };
  }

  // ─── Cloud Ollama (OpenRouter / Groq) ───────────────────────────

  private async generateCloud(modelInfo: OllamaModelInfo, request: AIRequest): Promise<AIResponse> {
    const startTime = Date.now();

    // Cloud endpoints use OpenAI-compatible API
    const apiKey = modelInfo.endpoint.includes('openrouter')
      ? process.env.OPENROUTER_API_KEY || ''
      : process.env.GROQ_API_KEY || '';

    if (!apiKey) {
      throw new Error(`${modelInfo.name} requires ${modelInfo.endpoint.includes('openrouter') ? 'OPENROUTER_API_KEY' : 'GROQ_API_KEY'} env var`);
    }

    const response = await fetch(`${modelInfo.endpoint}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...(modelInfo.endpoint.includes('openrouter') ? { 'HTTP-Referer': 'https://aura.local', 'X-Title': 'AURA' } : {}),
      },
      body: JSON.stringify({
        model: modelInfo.name,
        messages: request.messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        temperature: request.config.temperature,
        max_tokens: request.config.maxTokens,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`${modelInfo.name} returned HTTP ${response.status}: ${errBody.slice(0, 200)}`);
    }

    const data = await response.json() as {
      choices: { message: { content: string } }[];
      usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
    };

    return {
      content: data.choices?.[0]?.message?.content || '',
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0,
      },
      model: request.config.model,
      latency: Date.now() - startTime,
    };
  }

  // ─── List models from local Ollama ─────────────────────────────

  async listAvailableModels(): Promise<string[]> {
    const local = await this.listLocalModels();
    const supported = Object.keys(SUPPORTED_MODELS);
    const available = [...new Set([...local, ...supported])];
    return available.sort();
  }

  // ─── Pull a model (local) ──────────────────────────────────────

  async pullModel(model: string): Promise<boolean> {
    try {
      await this.client.pullModel(model);
      return true;
    } catch {
      return false;
    }
  }

  async showModelDetails(model: string): Promise<Record<string, unknown> | null> {
    try {
      return await this.client.showModel(model);
    } catch {
      return null;
    }
  }
}

// ─── Singleton ─────────────────────────────────────────────────────────────

let _ollamaInstance: OllamaProvider | null = null;

export function getOllamaProvider(): OllamaProvider {
  if (!_ollamaInstance) {
    _ollamaInstance = new OllamaProvider();
  }
  return _ollamaInstance;
}

export function resetOllamaProvider(): void {
  _ollamaInstance = null;
}
