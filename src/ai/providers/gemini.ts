// ═══════════════════════════════════════════════════════════════════════════
// AURA — Google AI (Gemini) Provider
// SDK-first, HTTP-fallback, graceful degradation
// ═══════════════════════════════════════════════════════════════════════════

import { AIRequest, AIResponse } from '../../types.js';
import { getEnv } from '../../config/env.js';

// ─── SDK Import (dynamic, may fail) ───────────────────────────

let GoogleGenAI: any = null;
try {
  GoogleGenAI = await import('@google/generative-ai');
} catch {
  // SDK not available — will use HTTP fallback
}

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

// ─── Public API ───────────────────────────────────────────────

export async function completeGemini(request: AIRequest): Promise<AIResponse> {
  const env = getEnv();
  if (!env.gemini.available) {
    throw new Error('Gemini API key not configured. Set GEMINI_API_KEY in .env');
  }

  const apiKey = env.gemini.apiKey;
  const model = request.config.model || 'gemini-1.5-flash';
  const startTime = Date.now();

  // Try SDK first
  if (GoogleGenAI) {
    try {
      return await sdkComplete(apiKey, model, request);
    } catch (sdkErr) {
      console.warn(`  ⚠ [gemini] SDK call failed, falling back to HTTP: ${(sdkErr as Error).message}`);
    }
  }

  // HTTP fallback
  return await httpComplete(apiKey, model, request, startTime);
}

// ─── SDK Implementation ───────────────────────────────────────

async function sdkComplete(apiKey: string, model: string, request: AIRequest): Promise<AIResponse> {
  const { GoogleGenerativeAI } = GoogleGenAI;
  const genAI = new GoogleGenerativeAI(apiKey);
  const genModel = genAI.getGenerativeModel({ model });

  const startTime = Date.now();

  // Build the prompt from messages
  const lastMessage = request.messages[request.messages.length - 1];
  const systemPrompt = request.system || '';
  const fullPrompt = systemPrompt
    ? `${systemPrompt}\n\n${lastMessage?.content || ''}`
    : lastMessage?.content || '';

  const result = await genModel.generateContent(fullPrompt);
  const response = result.response;

  return {
    content: response.text(),
    usage: {
      promptTokens: response.usageMetadata?.promptTokenCount || 0,
      completionTokens: response.usageMetadata?.candidatesTokenCount || 0,
      totalTokens: (response.usageMetadata?.promptTokenCount || 0) + (response.usageMetadata?.candidatesTokenCount || 0),
    },
    model,
    latency: Date.now() - startTime,
  };
}

// ─── HTTP Fallback Implementation ─────────────────────────────

async function httpComplete(apiKey: string, model: string, request: AIRequest, startTime: number): Promise<AIResponse> {
  const lastMessage = request.messages[request.messages.length - 1];
  const systemPrompt = request.system || '';
  const contents = request.messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const url = `${GEMINI_API_BASE}/${model}:generateContent?key=${apiKey}`;

  const body: any = {
    contents,
    generationConfig: {
      temperature: request.config.temperature ?? 0.3,
      maxOutputTokens: request.config.maxTokens || 4096,
    },
  };

  if (systemPrompt) {
    body.systemInstruction = {
      parts: [{ text: systemPrompt }],
    };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Gemini API error (${response.status}): ${errBody}`);
  }

  const data = await response.json() as any;

  const text = data.candidates?.[0]?.content?.parts
    ?.map((p: any) => p.text)
    .filter(Boolean)
    .join('') || '';

  return {
    content: text,
    usage: {
      promptTokens: data.usageMetadata?.promptTokenCount || 0,
      completionTokens: data.usageMetadata?.candidatesTokenCount || 0,
      totalTokens: (data.usageMetadata?.promptTokenCount || 0) + (data.usageMetadata?.candidatesTokenCount || 0),
    },
    model,
    latency: Date.now() - startTime,
  };
}
