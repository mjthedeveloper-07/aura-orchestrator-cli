// ═══════════════════════════════════════════════════════════════════════════
// AURA — OAuth Authentication System
// Multi-provider OAuth2 token management, refresh flow, and secure storage
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { txt } from '../cli/ui/theme.js';
import { getEnv } from '../config/env.js';

export type OAuthProvider = 'github' | 'google' | 'anthropic' | 'openai' | 'tavily' | 'twitter' | 'linkedin';

export interface OAuthToken {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  scope: string[];
  provider: OAuthProvider;
  tokenType: 'bearer' | 'basic' | 'api-key';
}

export interface OAuthSession {
  id: string;
  provider: OAuthProvider;
  token: OAuthToken;
  createdAt: number;
  lastUsed: number;
  label: string;
  metadata: Record<string, string>;
}

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  authEndpoint: string;
  tokenEndpoint: string;
  scopes: string[];
}

// ─── Provider Configurations ────────────────────────────────────────────

const PROVIDER_CONFIGS: Record<OAuthProvider, { scopes: string[]; authUrl: string; tokenUrl: string }> = {
  github: {
    scopes: ['repo', 'user', 'read:org'],
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
  },
  google: {
    scopes: ['https://www.googleapis.com/auth/cloud-platform', 'https://www.googleapis.com/auth/generative-language'],
    authUrl: 'https://accounts.google.com/o/oauth2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
  },
  anthropic: {
    scopes: ['api:read', 'api:write'],
    authUrl: 'https://console.anthropic.com',
    tokenUrl: 'https://api.anthropic.com/v1/oauth/token',
  },
  openai: {
    scopes: ['api:read', 'api:write'],
    authUrl: 'https://platform.openai.com',
    tokenUrl: 'https://api.openai.com/v1/oauth/token',
  },
  tavily: {
    scopes: ['search:web'],
    authUrl: 'https://app.tavily.com',
    tokenUrl: 'https://api.tavily.com/v1/oauth/token',
  },
  twitter: {
    scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
    authUrl: 'https://twitter.com/i/oauth2/authorize',
    tokenUrl: 'https://api.twitter.com/2/oauth2/token',
  },
  linkedin: {
    scopes: ['r_liteprofile', 'r_emailaddress', 'w_member_social'],
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization',
    tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
  },
};

export class OAuthManager {
  private sessions: Map<string, OAuthSession> = new Map();
  private apiKeys: Map<OAuthProvider, string> = new Map();
  private static instance: OAuthManager;

  static getInstance(): OAuthManager {
    if (!OAuthManager.instance) {
      OAuthManager.instance = new OAuthManager();
    }
    return OAuthManager.instance;
  }

  constructor() {
    // Auto-load API keys from environment
    this.loadApiKeysFromEnv();
  }

  private loadApiKeysFromEnv(): void {
    const env = getEnv();

    if (env.github.available) {
      this.apiKeys.set('github', env.github.token);
    }
    if (env.anthropic.available) {
      this.apiKeys.set('anthropic', env.anthropic.apiKey);
    }
    if (env.openai.available) {
      this.apiKeys.set('openai', env.openai.apiKey);
    }
    if (env.gemini.available) {
      this.apiKeys.set('google', env.gemini.apiKey);
    }
    if (env.tavily.available) {
      this.apiKeys.set('tavily', env.tavily.apiKey);
    }
  }

  // ─── API Key Registration (Simple Mode) ───────────────────────────

  registerApiKey(provider: OAuthProvider, key: string): void {
    this.apiKeys.set(provider, key);
    this.log('API key registered for', provider);
  }

  hasApiKey(provider: OAuthProvider): boolean {
    return this.apiKeys.has(provider) && this.apiKeys.get(provider)!.length > 0;
  }

  getApiKey(provider: OAuthProvider): string | undefined {
    return this.apiKeys.get(provider);
  }

  // ─── OAuth2 Authorization URL Generation ──────────────────────────

  getAuthorizationUrl(provider: OAuthProvider, config?: Partial<OAuthConfig>): string {
    const providerCfg = PROVIDER_CONFIGS[provider];
    const clientId = config?.clientId || process.env[`${provider.toUpperCase()}_CLIENT_ID`] || '';

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: config?.redirectUri || 'http://localhost:3000/auth/callback',
      response_type: 'code',
      scope: (config?.scopes || providerCfg.scopes).join(' '),
      state: uuid(),
    });

    return `${providerCfg.authUrl}?${params.toString()}`;
  }

  // ─── Token Exchange (Authorization Code → Token) ──────────────────

  async exchangeCodeForToken(
    provider: OAuthProvider,
    code: string,
    config?: Partial<OAuthConfig>
  ): Promise<OAuthToken> {
    const providerCfg = PROVIDER_CONFIGS[provider];
    const clientId = config?.clientId || process.env[`${provider.toUpperCase()}_CLIENT_ID`] || '';
    const clientSecret = config?.clientSecret || process.env[`${provider.toUpperCase()}_CLIENT_SECRET`] || '';

    const response = await fetch(providerCfg.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: config?.redirectUri || 'http://localhost:3000/auth/callback',
        grant_type: 'authorization_code',
      }),
    }).catch((err: Error) => {
      throw new Error(`OAuth token exchange failed for ${provider}: ${err.message}`);
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(
        `OAuth token exchange failed for ${provider}: HTTP ${response.status} ${(errorBody as Record<string, string>).error || response.statusText}`
      );
    }

    let data: {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      token_type?: string;
    };
    try {
      data = await response.json() as typeof data;
    } catch (err) {
      throw new Error(`OAuth token exchange failed for ${provider}: invalid response JSON`);
    }

    const token: OAuthToken = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : Date.now() + 3600000,
      scope: data.scope?.split(' ') || providerCfg.scopes,
      provider,
      tokenType: (data.token_type as 'bearer' | 'basic') || 'bearer',
    };

    return token;
  }

  // ─── Token Refresh ────────────────────────────────────────────────

  async refreshToken(sessionId: string): Promise<OAuthToken | null> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.token.refreshToken) return null;

    const provider = session.provider;
    const providerCfg = PROVIDER_CONFIGS[provider];
    const clientId = process.env[`${provider.toUpperCase()}_CLIENT_ID`] || '';
    const clientSecret = process.env[`${provider.toUpperCase()}_CLIENT_SECRET`] || '';

    try {
      const response = await fetch(providerCfg.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: session.token.refreshToken,
          grant_type: 'refresh_token',
        }),
      });

      const data = await response.json() as {
        access_token: string;
        refresh_token?: string;
        expires_in?: number;
      };

      const newToken: OAuthToken = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || session.token.refreshToken,
        expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : Date.now() + 3600000,
        scope: session.token.scope,
        provider,
        tokenType: 'bearer',
      };

      // Update session
      session.token = newToken;
      session.lastUsed = Date.now();

      return newToken;
    } catch (err) {
      this.log('Token refresh failed for', provider, (err as Error).message);
      return null;
    }
  }

  // ─── Session Management ───────────────────────────────────────────

  createSession(provider: OAuthProvider, token: OAuthToken, label?: string): OAuthSession {
    const session: OAuthSession = {
      id: uuid(),
      provider,
      token,
      createdAt: Date.now(),
      lastUsed: Date.now(),
      label: label || `${provider} session`,
      metadata: {},
    };

    this.sessions.set(session.id, session);
    return session;
  }

  getSession(sessionId: string): OAuthSession | undefined {
    return this.sessions.get(sessionId);
  }

  listSessions(provider?: OAuthProvider): OAuthSession[] {
    const all = Array.from(this.sessions.values());
    return provider ? all.filter((s) => s.provider === provider) : all;
  }

  revokeSession(sessionId: string): void {
    this.sessions.delete(sessionId);
    this.log('Session revoked:', sessionId.slice(0, 8));
  }

  revokeAllSessions(): void {
    this.sessions.clear();
    this.log('All OAuth sessions revoked');
  }

  // ─── Token Validation & Auto-Refresh ─────────────────────────────

  async getValidToken(sessionId: string): Promise<OAuthToken | null> {
    const session = this.sessions.get(sessionId);
    if (!session) return null;

    // Check if token is expired (with 5 min buffer)
    if (Date.now() > session.token.expiresAt - 300000) {
      // Try to refresh
      const refreshed = await this.refreshToken(sessionId);
      if (refreshed) return refreshed;

      // Refresh failed — token is expired
      this.log('Token expired and refresh failed for', session.provider);
      return null;
    }

    session.lastUsed = Date.now();
    return session.token;
  }

  // ─── Status & Stats ─────────────────────────────────────────────

  getStatus(): Array<{ provider: OAuthProvider; connected: boolean; method: 'api-key' | 'oauth2' | 'none'; sessionCount: number }> {
    const providers: OAuthProvider[] = ['github', 'google', 'anthropic', 'openai', 'tavily', 'twitter', 'linkedin'];

    return providers.map((provider) => {
      const sessions = this.listSessions(provider);
      const hasKey = this.hasApiKey(provider);

      return {
        provider,
        connected: hasKey || sessions.length > 0,
        method: sessions.length > 0 ? 'oauth2' : hasKey ? 'api-key' : 'none',
        sessionCount: sessions.length,
      };
    });
  }

  getStats(): { totalSessions: number; providersWithKeys: number; providersWithOAuth: number } {
    let providersWithKeys = 0;
    let providersWithOAuth = 0;

    for (const [, key] of this.apiKeys) {
      if (key) providersWithKeys++;
    }

    const oauthProviders = new Set(Array.from(this.sessions.values()).map((s) => s.provider));
    providersWithOAuth = oauthProviders.size;

    return {
      totalSessions: this.sessions.size,
      providersWithKeys,
      providersWithOAuth,
    };
  }

  private log(...args: unknown[]): void {
    console.log(`  ${txt.dim('[oauth]')}`, ...args);
  }
}

// ─── Singleton Export ──────────────────────────────────────────────────

let _oauthInstance: OAuthManager | null = null;

export function getOAuthManager(): OAuthManager {
  if (!_oauthInstance) {
    _oauthInstance = OAuthManager.getInstance();
  }
  return _oauthInstance;
}

export function resetOAuthManager(): void {
  _oauthInstance = null;
}
