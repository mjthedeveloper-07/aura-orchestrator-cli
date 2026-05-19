// ═══════════════════════════════════════════════════════════════════════════
// AURA — OpenAI (GPT) AI Provider
// SDK-first, HTTP-fallback, graceful degradation
// ═══════════════════════════════════════════════════════════════════════════

import { AIRequest, AIResponse } from '../../types.js';
import { getEnv } from '../../config/env.js';

// ─── SDK Import (dynamic, may fail) ───────────────────────────

let OpenAISDK: any = null;
try {
  OpenAISDK = await import('openai');
} catch {
  // SDK not available — will use HTTP fallback
}

const OPENAI_API_BASE = 'https://api.openai.com/v1/chat/completions';

// ─── Public API ───────────────────────────────────────────────

export async function completeOpenAI(request: AIRequest): Promise<AIResponse> {
  const env = getEnv();
  if (!env.openai.available) {
    throw new Error('OpenAI API key not configured. Set OPENAI_API_KEY in .env');
  }

  const apiKey = env.openai.apiKey;
  const model = request.config.model || 'gpt-4o';
  const startTime = Date.now();

  // Try SDK first
  if (OpenAISDK) {
    try {
      return await sdkComplete(apiKey, model, request);
    } catch (sdkErr) {
      console.warn(`  ⚠ [openai] SDK call failed, falling back to HTTP: ${(sdkErr as Error).message}`);
    }
  }

  // HTTP fallback
  return await httpComplete(apiKey, model, request, startTime);
}

// ─── SDK Implementation ───────────────────────────────────────

async function sdkComplete(apiKey: string, model: string, request: AIRequest): Promise<AIResponse> {
  const client = new OpenAISDK.default({ apiKey });
  const startTime = Date.now();

  const messages = request.messages.map(m => ({
    role: m.role,
    content: m.content,
  }));

  if (request.system) {
    messages.unshift({ role: 'system', content: request.system });
  }

  const response = await client.chat.completions.create({
    model,
    messages,
    max_tokens: request.config.maxTokens || 4096,
    temperature: request.config.temperature ?? 0.3,
  });

  return {
    content: response.choices[0]?.message?.content || '',
    usage: {
      promptTokens: response.usage?.prompt_tokens || 0,
      completionTokens: response.usage?.completion_tokens || 0,
      totalTokens: (response.usage?.prompt_tokens || 0) + (response.usage?.completion_tokens || 0),
    },
    model: response.model,
    latency: Date.now() - startTime,
  };
}

// ─── HTTP Fallback Implementation ─────────────────────────────

async function httpComplete(apiKey: string, model: string, request: AIRequest, startTime: number): Promise<AIResponse> {
  const messages = request.messages.map(m => ({
    role: m.role,
    content: m.content,
  }));

  if (request.system) {
    messages.unshift({ role: 'system', content: request.system });
  }

  const response = await fetch(OPENAI_API_BASE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: request.config.maxTokens || 4096,
      temperature: request.config.temperature ?? 0.3,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`OpenAI API error (${response.status}): ${errBody}`);
  }

  const data = await response.json() as any;

  return {
    content: data.choices[0]?.message?.content || '',
    usage: {
      promptTokens: data.usage?.prompt_tokens || 0,
      completionTokens: data.usage?.completion_tokens || 0,
      totalTokens: (data.usage?.prompt_tokens || 0) + (data.usage?.completion_tokens || 0),
    },
    model: data.model,
    latency: Date.now() - startTime,
  };
}
