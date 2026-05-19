// ═══════════════════════════════════════════════════════════════════════════
// AURA — NVIDIA NIM AI Provider
// Uses OpenAI-compatible HTTP API (no official JS SDK needed)
// Supports NVIDIA hosted NIM + self-hosted NIM endpoints
// ═══════════════════════════════════════════════════════════════════════════

import { AIRequest, AIResponse } from '../../types.js';
import { getEnv } from '../../config/env.js';

// ─── Supported Models ──────────────────────────────────────────────────────

interface NvidiaModelInfo {
  name: string;
  description: string;
  contextWindow: number;
}

const SUPPORTED_MODELS: Record<string, NvidiaModelInfo> = {
  'nvidia/llama-3.1-nemotron-70b-instruct': {
    name: 'nvidia/llama-3.1-nemotron-70b-instruct',
    description: 'Llama 3.1 Nemotron 70B Instruct',
    contextWindow: 128000,
  },
  'nvidia/llama-3.1-nemotron-51b-instruct': {
    name: 'nvidia/llama-3.1-nemotron-51b-instruct',
    description: 'Llama 3.1 Nemotron 51B Instruct',
    contextWindow: 128000,
  },
  'nvidia/nemotron-4-340b-instruct': {
    name: 'nvidia/nemotron-4-340b-instruct',
    description: 'Nemotron 4 340B Instruct',
    contextWindow: 4096,
  },
  'meta/llama-3.1-405b-instruct': {
    name: 'meta/llama-3.1-405b-instruct',
    description: 'Llama 3.1 405B Instruct',
    contextWindow: 128000,
  },
  'meta/llama-3.1-70b-instruct': {
    name: 'meta/llama-3.1-70b-instruct',
    description: 'Llama 3.1 70B Instruct',
    contextWindow: 128000,
  },
  'meta/llama-3.1-8b-instruct': {
    name: 'meta/llama-3.1-8b-instruct',
    description: 'Llama 3.1 8B Instruct',
    contextWindow: 128000,
  },
  'mistralai/mistral-large': {
    name: 'mistralai/mistral-large',
    description: 'Mistral Large',
    contextWindow: 128000,
  },
  'google/gemma-2-27b-it': {
    name: 'google/gemma-2-27b-it',
    description: 'Gemma 2 27B IT',
    contextWindow: 8192,
  },
  'google/gemma-2-9b-it': {
    name: 'google/gemma-2-9b-it',
    description: 'Gemma 2 9B IT',
    contextWindow: 8192,
  },
};

// ─── Public API ────────────────────────────────────────────────────────────

export async function completeNvidia(request: AIRequest): Promise<AIResponse> {
  const env = getEnv();
  if (!env.nvidia.available) {
    throw new Error('NVIDIA API key not configured. Set NVIDIA_API_KEY in .env');
  }

  const apiKey = env.nvidia.apiKey;
  const baseUrl = env.nvidia.baseUrl;
  const model = request.config.model || 'nvidia/llama-3.1-nemotron-70b-instruct';
  const startTime = Date.now();

  return await httpComplete(apiKey, baseUrl, model, request, startTime);
}

// ─── HTTP Implementation (OpenAI-compatible) ───────────────────────────────

async function httpComplete(
  apiKey: string,
  baseUrl: string,
  model: string,
  request: AIRequest,
  startTime: number,
): Promise<AIResponse> {
  const messages = request.messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  if (request.system) {
    messages.unshift({ role: 'system', content: request.system });
  }

  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: request.config.maxTokens || 4096,
      temperature: request.config.temperature ?? 0.3,
      top_p: request.config.topP ?? 0.95,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`NVIDIA NIM API error (${response.status}): ${errBody}`);
  }

  const data = (await response.json()) as {
    choices: { message: { content: string }; finish_reason: string }[];
    usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
    model: string;
  };

  return {
    content: data.choices?.[0]?.message?.content || '',
    usage: {
      promptTokens: data.usage?.prompt_tokens || 0,
      completionTokens: data.usage?.completion_tokens || 0,
      totalTokens: data.usage?.total_tokens || 0,
    },
    model: data.model || model,
    latency: Date.now() - startTime,
  };
}

// ─── Utility ───────────────────────────────────────────────────────────────

export function getNvidiaModelInfo(model: string): NvidiaModelInfo | undefined {
  return SUPPORTED_MODELS[model];
}

export function listNvidiaModels(): NvidiaModelInfo[] {
  return Object.values(SUPPORTED_MODELS);
}
