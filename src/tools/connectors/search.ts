// ═══════════════════════════════════════════════════════════════════════════
// AURA — Web Search Connector (Tavily API)
// SDK-first, HTTP-fallback, graceful degradation
// ═══════════════════════════════════════════════════════════════════════════

import { getEnv } from '../../config/env.js';

// ─── SDK Import (dynamic, may fail) ───────────────────────────

let TavilySDK: any = null;
try {
  TavilySDK = await import('@tavily/core');
} catch {
  // SDK not available — will use HTTP fallback
}

const TAVILY_API_BASE = 'https://api.tavily.com';

// ─── Types ────────────────────────────────────────────────────

export interface SearchResult {
  title: string;
  url: string;
  content: string;
  score: number;
  publishedDate?: string;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  answer?: string;
  totalResults: number;
  searchTime: number;
}

export interface TavilySearchOptions {
  maxResults?: number;
  searchDepth?: 'basic' | 'advanced';
  includeAnswer?: boolean;
  includeDomains?: string[];
  excludeDomains?: string[];
  topic?: 'general' | 'news';
  days?: number;
}

// ─── Public API ───────────────────────────────────────────────

export async function searchWeb(
  query: string,
  options: TavilySearchOptions = {}
): Promise<SearchResponse> {
  const env = getEnv();
  if (!env.tavily.available) {
    throw new Error('Tavily API key not configured. Set TAVILY_API_KEY in .env');
  }

  const apiKey = env.tavily.apiKey;
  const startTime = Date.now();

  // Try SDK first
  if (TavilySDK) {
    try {
      return await sdkSearch(apiKey, query, options);
    } catch (sdkErr) {
      console.warn(`  ⚠ [tavily] SDK call failed, falling back to HTTP: ${(sdkErr as Error).message}`);
    }
  }

  // HTTP fallback
  return await httpSearch(apiKey, query, options, startTime);
}

export async function searchNews(
  query: string,
  maxResults = 5,
  days = 7
): Promise<SearchResponse> {
  return searchWeb(query, {
    maxResults,
    searchDepth: 'advanced',
    topic: 'news',
    days,
    includeAnswer: true,
  });
}

export async function searchWithAnswer(query: string): Promise<{ answer: string; sources: SearchResult[] }> {
  const response = await searchWeb(query, {
    maxResults: 5,
    searchDepth: 'advanced',
    includeAnswer: true,
  });

  return {
    answer: response.answer || '',
    sources: response.results,
  };
}

export async function testConnection(): Promise<{ ok: boolean; error?: string }> {
  const env = getEnv();
  if (!env.tavily.available) {
    return { ok: false, error: 'Tavily API key not configured' };
  }

  try {
    await searchWeb('test connection', { maxResults: 1 });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

// ─── SDK Implementation ───────────────────────────────────────

async function sdkSearch(
  apiKey: string,
  query: string,
  options: TavilySearchOptions
): Promise<SearchResponse> {
  const tavilyClient = TavilySDK.tavily({ apiKey });
  const startTime = Date.now();

  const response = await tavilyClient.search(query, {
    maxResults: options.maxResults || 10,
    searchDepth: options.searchDepth || 'basic',
    includeAnswer: options.includeAnswer ?? true,
    includeDomains: options.includeDomains,
    excludeDomains: options.excludeDomains,
    topic: options.topic || 'general',
    days: options.days,
  });

  return {
    query,
    results: (response.results || []).map((r: any) => ({
      title: r.title || '',
      url: r.url || '',
      content: r.content || '',
      score: r.score || 0,
      publishedDate: r.publishedDate,
    })),
    answer: response.answer,
    totalResults: response.results?.length || 0,
    searchTime: Date.now() - startTime,
  };
}

// ─── HTTP Fallback Implementation ─────────────────────────────

async function httpSearch(
  apiKey: string,
  query: string,
  options: TavilySearchOptions,
  startTime: number
): Promise<SearchResponse> {
  const response = await fetch(`${TAVILY_API_BASE}/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query,
      max_results: options.maxResults || 10,
      search_depth: options.searchDepth || 'basic',
      include_answer: options.includeAnswer ?? true,
      include_domains: options.includeDomains,
      exclude_domains: options.excludeDomains,
      topic: options.topic || 'general',
      days: options.days,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Tavily API error (${response.status}): ${errBody}`);
  }

  const data = await response.json() as any;

  return {
    query,
    results: (data.results || []).map((r: any) => ({
      title: r.title || '',
      url: r.url || '',
      content: r.content || '',
      score: r.score || 0,
      publishedDate: r.publishedDate,
    })),
    answer: data.answer,
    totalResults: data.results?.length || 0,
    searchTime: Date.now() - startTime,
  };
}
