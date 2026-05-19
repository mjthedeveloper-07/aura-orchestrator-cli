// ═══════════════════════════════════════════════════════════════════════════
// AURA — Anthropic (Claude) AI Provider
// SDK-first, HTTP-fallback, graceful degradation
// ═══════════════════════════════════════════════════════════════════════════

import { AIRequest, AIResponse } from '../../types.js';
import { getEnv } from '../../config/env.js';

// ─── SDK Import (dynamic, may fail) ───────────────────────────

let AnthropicSDK: any = null;
try {
  // Dynamic import allows graceful fallback if SDK not installed
  AnthropicSDK = await import('@anthropic-ai/sdk');
} catch {
  // SDK not available — will use HTTP fallback
}

const ANTHROPIC_API_BASE = 'https://api.anthropic.com/v1/messages';

// ─── Public API ───────────────────────────────────────────────

export async function completeAnthropic(request: AIRequest): Promise<AIResponse> {
  const env = getEnv();
  if (!env.anthropic.available) {
    throw new Error('Anthropic API key not configured. Set ANTHROPIC_API_KEY in .env');
  }

  const apiKey = env.anthropic.apiKey;
  const model = request.config.model || 'claude-3-haiku-20240307';
  const startTime = Date.now();

  // Try SDK first
  if (AnthropicSDK) {
    try {
      return await sdkComplete(apiKey, model, request);
    } catch (sdkErr) {
      // SDK failed — fall through to HTTP
      console.warn(`  ⚠ [anthropic] SDK call failed, falling back to HTTP: ${(sdkErr as Error).message}`);
    }
  }

  // HTTP fallback
  return await httpComplete(apiKey, model, request, startTime);
}

// ─── SDK Implementation ───────────────────────────────────────

async function sdkComplete(apiKey: string, model: string, request: AIRequest): Promise<AIResponse> {
  const client = new AnthropicSDK.default({ apiKey });
  const startTime = Date.now();

  const systemMsg = request.system || request.messages.find(m => m.role === 'system')?.content;
  const userMessages = request.messages.filter(m => m.role !== 'system');

  const response = await client.messages.create({
    model,
    max_tokens: request.config.maxTokens || 4096,
    temperature: request.config.temperature ?? 0.3,
    system: systemMsg,
    messages: userMessages.map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    })),
  });

  // Extract text content
  let content = '';
  for (const block of response.content) {
    if (block.type === 'text') content += block.text;
  }

  return {
    content,
    usage: {
      promptTokens: response.usage?.input_tokens || 0,
      completionTokens: response.usage?.output_tokens || 0,
      totalTokens: (response.usage?.input_tokens || 0) + (response.usage?.output_tokens || 0),
    },
    model: response.model,
    latency: Date.now() - startTime,
  };
}

// ─── HTTP Fallback Implementation ─────────────────────────────

async function httpComplete(apiKey: string, model: string, request: AIRequest, startTime: number): Promise<AIResponse> {
  const systemMsg = request.system || request.messages.find(m => m.role === 'system')?.content;
  const userMessages = request.messages.filter(m => m.role !== 'system');

  const response = await fetch(ANTHROPIC_API_BASE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: request.config.maxTokens || 4096,
      temperature: request.config.temperature ?? 0.3,
      system: systemMsg,
      messages: userMessages.map(m => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Anthropic API error (${response.status}): ${errBody}`);
  }

  const data = await response.json() as any;

  let content = '';
  for (const block of data.content) {
    if (block.type === 'text') content += block.text;
  }

  return {
    content,
    usage: {
      promptTokens: data.usage?.input_tokens || 0,
      completionTokens: data.usage?.output_tokens || 0,
      totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
    },
    model: data.model,
    latency: Date.now() - startTime,
  };
}
