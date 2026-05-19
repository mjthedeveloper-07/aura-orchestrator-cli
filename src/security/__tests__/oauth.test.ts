// ═══════════════════════════════════════════════════════════════════════════
// AURA — OAuthManager Unit Tests
// Covers: API key management, auth URLs, session management,
//         token validation/refresh, status/stats, and edge cases
// ═══════════════════════════════════════════════════════════════════════════

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { OAuthManager, OAuthToken, OAuthSession, resetOAuthManager } from '../oauth.js';

// ─── Mocks ───────────────────────────────────────────────────────────────

// Mock uuid to return sequential deterministic IDs
let _uuidCounter = 0;
vi.mock('uuid', () => ({
  v4: vi.fn(() => {
    _uuidCounter++;
    return `mock-uuid-${String(_uuidCounter).padStart(5, '0')}`;
  }),
}));

// Mock getEnv to return empty config (no API keys from env)
vi.mock('../../config/env.js', () => ({
  getEnv: vi.fn(() => ({
    anthropic: { apiKey: '', available: false },
    openai: { apiKey: '', available: false },
    gemini: { apiKey: '', available: false },
    github: { token: '', available: false },
    tavily: { apiKey: '', available: false },
    defaultModel: 'test-model',
    logLevel: 'info',
    autonomous: true,
  })),
}));

// Mock theme to prevent chalk/terminal issues in test
vi.mock('../../cli/ui/theme.js', () => ({
  txt: {
    dim: vi.fn((s: string) => s),
    primary: vi.fn((s: string) => s),
    success: vi.fn((s: string) => s),
    warning: vi.fn((s: string) => s),
    error: vi.fn((s: string) => s),
    accent: vi.fn((s: string) => s),
    bold: vi.fn((s: string) => s),
    muted: vi.fn((s: string) => s),
    label: vi.fn((s: string) => s),
    code: vi.fn((s: string) => s),
    status: vi.fn((s: string) => s),
  },
}));

// ─── Helpers ─────────────────────────────────────────────────────────────

function makeToken(overrides: Partial<OAuthToken> = {}): OAuthToken {
  return {
    accessToken: 'access-token-abc',
    refreshToken: 'refresh-token-xyz',
    expiresAt: Date.now() + 3600_000, // 1 hour from now
    scope: ['repo', 'user'],
    provider: 'github',
    tokenType: 'bearer',
    ...overrides,
  };
}

function makeExpiredToken(overrides: Partial<OAuthToken> = {}): OAuthToken {
  return makeToken({
    expiresAt: Date.now() - 60_000, // expired 1 minute ago
    ...overrides,
  });
}

function makeExpiringToken(overrides: Partial<OAuthToken> = {}): OAuthToken {
  return makeToken({
    expiresAt: Date.now() + 240_000, // expires in 4 min (within 5-min buffer)
    ...overrides,
  });
}

// ─── Tests ───────────────────────────────────────────────────────────────

describe('OAuthManager', () => {
  let manager: OAuthManager;

  beforeEach(() => {
    _uuidCounter = 0;
    resetOAuthManager();
    manager = new OAuthManager();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ═════════════════════════════════════════════════════════════════════
  // API Key Management
  // ═════════════════════════════════════════════════════════════════════

  describe('API Key Management', () => {
    it('should register an API key for a provider', () => {
      manager.registerApiKey('github', 'ghp_test123');
      expect(manager.hasApiKey('github')).toBe(true);
      expect(manager.getApiKey('github')).toBe('ghp_test123');
    });

    it('should return false for unregistered providers', () => {
      expect(manager.hasApiKey('github')).toBe(false);
    });

    it('should return undefined for unregistered providers', () => {
      expect(manager.getApiKey('twitter')).toBeUndefined();
    });

    it('should overwrite an existing API key', () => {
      manager.registerApiKey('openai', 'sk-first');
      manager.registerApiKey('openai', 'sk-second');
      expect(manager.getApiKey('openai')).toBe('sk-second');
    });

    it('should handle empty string keys as not available', () => {
      manager.registerApiKey('anthropic', '');
      expect(manager.hasApiKey('anthropic')).toBe(false);
    });

    it('should register multiple providers independently', () => {
      manager.registerApiKey('github', 'ghp_123');
      manager.registerApiKey('openai', 'sk-456');
      manager.registerApiKey('tavily', 'tvly-789');

      expect(manager.hasApiKey('github')).toBe(true);
      expect(manager.hasApiKey('openai')).toBe(true);
      expect(manager.hasApiKey('tavily')).toBe(true);
      expect(manager.hasApiKey('twitter')).toBe(false);
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // OAuth2 Authorization URL Generation
  // ═════════════════════════════════════════════════════════════════════

  describe('Authorization URL Generation', () => {
    it('should generate a valid GitHub authorization URL', () => {
      const url = manager.getAuthorizationUrl('github', {
        clientId: 'gh-client-id',
        redirectUri: 'http://localhost:3000/callback',
        scopes: ['repo', 'user'],
      });

      expect(url).toContain('https://github.com/login/oauth/authorize');
      expect(url).toContain('client_id=gh-client-id');
      expect(url).toContain('redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fcallback');
      expect(url).toContain('response_type=code');
      expect(url).toContain('scope=repo+user');
      expect(url).toContain('state=mock-uuid-00001');
    });

    it('should use default redirect URI when not provided', () => {
      const url = manager.getAuthorizationUrl('github', {
        clientId: 'gh-client-id',
      });

      expect(url).toContain('redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fauth%2Fcallback');
    });

    it('should use provider default scopes when custom scopes not provided', () => {
      const url = manager.getAuthorizationUrl('linkedin', {
        clientId: 'li-client-id',
      });

      expect(url).toContain('scope=r_liteprofile+r_emailaddress+w_member_social');
    });

    it('should generate URL for Google provider', () => {
      const url = manager.getAuthorizationUrl('google', {
        clientId: 'google-client',
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });

      expect(url).toContain('https://accounts.google.com/o/oauth2/auth');
      expect(url).toContain('client_id=google-client');
    });

    it('should generate URL for Twitter provider', () => {
      const url = manager.getAuthorizationUrl('twitter', {
        clientId: 'twitter-client',
        scopes: ['tweet.read', 'tweet.write'],
      });

      expect(url).toContain('https://twitter.com/i/oauth2/authorize');
      expect(url).toContain('client_id=twitter-client');
    });

    it('should fail gracefully with empty client ID', () => {
      const url = manager.getAuthorizationUrl('github');
      expect(url).toContain('client_id='); // empty but present
      expect(url).toContain('https://github.com/login/oauth/authorize');
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Token Exchange (HTTP)
  // ═════════════════════════════════════════════════════════════════════

  describe('Token Exchange (exchangeCodeForToken)', () => {
    it('should exchange an auth code for a token on success', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          access_token: 'new-access-token',
          refresh_token: 'new-refresh-token',
          expires_in: 3600,
          scope: 'repo user',
          token_type: 'bearer',
        }),
      };
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      const token = await manager.exchangeCodeForToken('github', 'auth-code-123', {
        clientId: 'gh-client',
        clientSecret: 'gh-secret',
      });

      expect(token.accessToken).toBe('new-access-token');
      expect(token.refreshToken).toBe('new-refresh-token');
      expect(token.provider).toBe('github');
      expect(token.tokenType).toBe('bearer');
      expect(token.scope).toEqual(['repo', 'user']);
      expect(token.expiresAt).toBeGreaterThan(Date.now());

      // Verify fetch was called correctly
      expect(globalThis.fetch).toHaveBeenCalledWith(
        'https://github.com/login/oauth/access_token',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: expect.stringContaining('"grant_type":"authorization_code"'),
        })
      );
    });

    it('should throw on network failure', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'));

      await expect(
        manager.exchangeCodeForToken('github', 'auth-code-123', {
          clientId: 'gh-client',
          clientSecret: 'gh-secret',
        })
      ).rejects.toThrow('OAuth token exchange failed for github');
    });

    it('should throw on HTTP error response', async () => {
      const mockResponse = {
        ok: false,
        status: 401,
        json: vi.fn().mockResolvedValue({ error: 'invalid_client' }),
      };
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      await expect(
        manager.exchangeCodeForToken('openai', 'code', {
          clientId: 'client',
          clientSecret: 'secret',
        })
      ).rejects.toThrow('OAuth token exchange failed for openai');
    });

    it('should handle missing expiry by using default 1 hour', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          access_token: 'token',
          scope: '',
          token_type: 'bearer',
          // no expires_in
        }),
      };
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      const token = await manager.exchangeCodeForToken('tavily', 'code', {
        clientId: 'client',
        clientSecret: 'secret',
      });

      // Default expiry: now + 1 hour
      expect(token.expiresAt).toBeGreaterThan(Date.now() + 3500_000); // > 58 min
      expect(token.expiresAt).toBeLessThan(Date.now() + 3600_000 + 1000); // < 1h1m
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Session Management
  // ═════════════════════════════════════════════════════════════════════

  describe('Session Management', () => {
    it('should create a session with correct fields', () => {
      const token = makeToken();
      const session = manager.createSession('github', token, 'Test GitHub session');

      expect(session.id).toBe('mock-uuid-00001');
      expect(session.provider).toBe('github');
      expect(session.token).toBe(token);
      expect(session.label).toBe('Test GitHub session');
      expect(session.createdAt).toBeGreaterThan(0);
      expect(session.lastUsed).toBeGreaterThan(0);
      expect(session.metadata).toEqual({});
    });

    it('should create session with default label when not provided', () => {
      const token = makeToken();
      const session = manager.createSession('twitter', token);

      expect(session.label).toBe('twitter session');
    });

    it('should retrieve a session by ID', () => {
      const token = makeToken();
      const session = manager.createSession('google', token);
      const retrieved = manager.getSession(session.id);

      expect(retrieved).toBeDefined();
      expect(retrieved!.id).toBe(session.id);
      expect(retrieved!.provider).toBe('google');
    });

    it('should return undefined for non-existent session', () => {
      expect(manager.getSession('non-existent-id')).toBeUndefined();
    });

    it('should list all sessions', () => {
      manager.createSession('github', makeToken());
      manager.createSession('openai', makeToken({ provider: 'openai' }));
      manager.createSession('twitter', makeToken({ provider: 'twitter' }));

      const all = manager.listSessions();
      expect(all).toHaveLength(3);
    });

    it('should list sessions filtered by provider', () => {
      manager.createSession('github', makeToken());
      manager.createSession('github', makeToken());
      manager.createSession('openai', makeToken({ provider: 'openai' }));

      const githubSessions = manager.listSessions('github');
      expect(githubSessions).toHaveLength(2);

      const openaiSessions = manager.listSessions('openai');
      expect(openaiSessions).toHaveLength(1);

      const twitterSessions = manager.listSessions('twitter');
      expect(twitterSessions).toHaveLength(0);
    });

    it('should revoke a single session', () => {
      const s1 = manager.createSession('github', makeToken());
      const s2 = manager.createSession('github', makeToken());

      expect(manager.listSessions()).toHaveLength(2);

      manager.revokeSession(s1.id);
      expect(manager.listSessions()).toHaveLength(1);
      expect(manager.getSession(s1.id)).toBeUndefined();
      expect(manager.getSession(s2.id)).toBeDefined();
    });

    it('should revoke all sessions', () => {
      manager.createSession('github', makeToken());
      manager.createSession('openai', makeToken({ provider: 'openai' }));
      manager.createSession('twitter', makeToken({ provider: 'twitter' }));

      expect(manager.listSessions()).toHaveLength(3);

      manager.revokeAllSessions();
      expect(manager.listSessions()).toHaveLength(0);
    });

    it('should not throw when revoking non-existent session', () => {
      expect(() => manager.revokeSession('non-existent')).not.toThrow();
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Token Refresh
  // ═════════════════════════════════════════════════════════════════════

  describe('Token Refresh (refreshToken)', () => {
    it('should return null for non-existent session', async () => {
      const result = await manager.refreshToken('non-existent');
      expect(result).toBeNull();
    });

    it('should return null for session without refresh token', async () => {
      const token = makeToken({ refreshToken: undefined });
      const session = manager.createSession('github', token);
      const result = await manager.refreshToken(session.id);

      expect(result).toBeNull();
    });

    it('should refresh token on success', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          access_token: 'refreshed-access-token',
          refresh_token: 'new-refresh-token-456',
          expires_in: 7200,
        }),
      };
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      const token = makeToken({ refreshToken: 'old-refresh-token' });
      const session = manager.createSession('github', token);

      const result = await manager.refreshToken(session.id);

      expect(result).not.toBeNull();
      expect(result!.accessToken).toBe('refreshed-access-token');
      expect(result!.refreshToken).toBe('new-refresh-token-456');
      expect(result!.provider).toBe('github');

      // Verify the session was updated with the new token
      const updatedSession = manager.getSession(session.id);
      expect(updatedSession!.token.accessToken).toBe('refreshed-access-token');
      expect(updatedSession!.token.refreshToken).toBe('new-refresh-token-456');
    });

    it('should preserve old refresh token if server does not return new one', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          access_token: 'new-access',
          // no refresh_token in response
          expires_in: 3600,
        }),
      };
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      const token = makeToken({ refreshToken: 'original-refresh-token' });
      const session = manager.createSession('github', token);

      const result = await manager.refreshToken(session.id);

      expect(result!.refreshToken).toBe('original-refresh-token');
    });

    it('should return null on network failure', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network timeout'));

      const token = makeToken({ refreshToken: 'rt' });
      const session = manager.createSession('github', token);

      const result = await manager.refreshToken(session.id);
      expect(result).toBeNull();
    });

    it('should update lastUsed timestamp on refresh', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          access_token: 'new-token',
          expires_in: 3600,
        }),
      };
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      const token = makeToken({ refreshToken: 'rt' });
      const session = manager.createSession('github', token);

      const oldLastUsed = session.lastUsed;
      await new Promise((r) => setTimeout(r, 5)); // Ensure time passes
      await manager.refreshToken(session.id);

      expect(session.lastUsed).toBeGreaterThan(oldLastUsed);
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Token Validation & Auto-Refresh
  // ═════════════════════════════════════════════════════════════════════

  describe('Token Validation (getValidToken)', () => {
    it('should return null for non-existent session', async () => {
      const result = await manager.getValidToken('non-existent');
      expect(result).toBeNull();
    });

    it('should return active token when not expired', async () => {
      const token = makeToken();
      const session = manager.createSession('github', token);

      const result = await manager.getValidToken(session.id);

      expect(result).not.toBeNull();
      expect(result!.accessToken).toBe(token.accessToken);
    });

    it('should update lastUsed for active tokens', async () => {
      const token = makeToken();
      const session = manager.createSession('github', token);

      const oldLastUsed = session.lastUsed;
      await new Promise((r) => setTimeout(r, 5));
      await manager.getValidToken(session.id);

      expect(session.lastUsed).toBeGreaterThan(oldLastUsed);
    });

    it('should try to refresh a token that is expiring (within 5-min buffer)', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          access_token: 'refreshed-token',
          expires_in: 3600,
        }),
      };
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      // Token expires in 4 minutes (within the 5-min buffer)
      const expiringToken = makeExpiringToken();
      const session = manager.createSession('github', expiringToken);

      const result = await manager.getValidToken(session.id);

      // Should have refreshed
      expect(result!.accessToken).toBe('refreshed-token');
    });

    it('should try to refresh an expired token', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({
          access_token: 'refreshed-expired',
          expires_in: 3600,
        }),
      };
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      const expiredToken = makeExpiredToken();
      const session = manager.createSession('github', expiredToken);

      const result = await manager.getValidToken(session.id);

      expect(result!.accessToken).toBe('refreshed-expired');
    });

    it('should return null when token is expired and refresh fails', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Refresh failed'));

      const expiredToken = makeExpiredToken({ refreshToken: 'rt' });
      const session = manager.createSession('github', expiredToken);

      const result = await manager.getValidToken(session.id);
      expect(result).toBeNull();
    });

    it('should return null when token is expired and has no refresh token', async () => {
      const expiredToken = makeExpiredToken({ refreshToken: undefined });
      const session = manager.createSession('github', expiredToken);

      const result = await manager.getValidToken(session.id);
      expect(result).toBeNull();
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Status & Stats
  // ═════════════════════════════════════════════════════════════════════

  describe('Status & Stats', () => {
    it('should return status for all 7 providers', () => {
      const status = manager.getStatus();
      expect(status).toHaveLength(7);

      const providers = status.map((s) => s.provider);
      expect(providers).toContain('github');
      expect(providers).toContain('google');
      expect(providers).toContain('anthropic');
      expect(providers).toContain('openai');
      expect(providers).toContain('tavily');
      expect(providers).toContain('twitter');
      expect(providers).toContain('linkedin');
    });

    it('should show provider as connected with API key method', () => {
      manager.registerApiKey('github', 'ghp_test');
      const status = manager.getStatus();
      const github = status.find((s) => s.provider === 'github')!;

      expect(github.connected).toBe(true);
      expect(github.method).toBe('api-key');
      expect(github.sessionCount).toBe(0);
    });

    it('should show provider as connected with OAuth2 method', () => {
      manager.createSession('google', makeToken({ provider: 'google' }));
      const status = manager.getStatus();
      const google = status.find((s) => s.provider === 'google')!;

      expect(google.connected).toBe(true);
      expect(google.method).toBe('oauth2');
      expect(google.sessionCount).toBe(1);
    });

    it('should show provider as not connected when no key or sessions', () => {
      const status = manager.getStatus();
      const twitter = status.find((s) => s.provider === 'twitter')!;

      expect(twitter.connected).toBe(false);
      expect(twitter.method).toBe('none');
      expect(twitter.sessionCount).toBe(0);
    });

    it('should return correct stats when no keys or sessions', () => {
      const stats = manager.getStats();
      expect(stats.totalSessions).toBe(0);
      expect(stats.providersWithKeys).toBe(0);
      expect(stats.providersWithOAuth).toBe(0);
    });

    it('should return correct stats with mixed connections', () => {
      manager.registerApiKey('github', 'ghp_test');
      manager.registerApiKey('openai', 'sk-test');
      manager.createSession('google', makeToken({ provider: 'google' }));
      manager.createSession('twitter', makeToken({ provider: 'twitter' }));

      const stats = manager.getStats();
      expect(stats.totalSessions).toBe(2);
      expect(stats.providersWithKeys).toBe(2);
      expect(stats.providersWithOAuth).toBe(2); // 2 providers with OAuth sessions
    });

    it('should reflect API key overwrite in stats', () => {
      manager.registerApiKey('github', 'ghp_test');
      expect(manager.getStats().providersWithKeys).toBe(1);

      manager.registerApiKey('github', '');
      // The key is still set but empty — hasApiKey should return false
      expect(manager.hasApiKey('github')).toBe(false);

      // stats checks if key is truthy
      const stats = manager.getStats();
      // providersWithKeys loops over apiKeys map values and checks if truthy
      // Since we set it to '', it's falsy
      expect(stats.providersWithKeys).toBe(0);
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Edge Cases & Singleton Integration
  // ═════════════════════════════════════════════════════════════════════

  describe('Edge Cases', () => {
    it('should handle multiple sessions for the same provider', () => {
      const s1 = manager.createSession('github', makeToken({ accessToken: 'token-1' }));
      const s2 = manager.createSession('github', makeToken({ accessToken: 'token-2' }));
      const s3 = manager.createSession('github', makeToken({ accessToken: 'token-3' }));

      expect(manager.listSessions('github')).toHaveLength(3);
      expect(manager.getSession(s1.id)!.token.accessToken).toBe('token-1');
      expect(manager.getSession(s2.id)!.token.accessToken).toBe('token-2');
      expect(manager.getSession(s3.id)!.token.accessToken).toBe('token-3');
    });

    it('should handle sessions across many providers', () => {
      const providers: Array<{ provider: 'github' | 'google' | 'openai' | 'twitter' | 'linkedin' | 'anthropic' | 'tavily'; }> = [
        { provider: 'github' },
        { provider: 'google' },
        { provider: 'openai' },
        { provider: 'twitter' },
        { provider: 'linkedin' },
        { provider: 'anthropic' },
        { provider: 'tavily' },
      ];

      for (const p of providers) {
        manager.createSession(p.provider, makeToken({ provider: p.provider }));
      }

      expect(manager.listSessions()).toHaveLength(7);

      for (const p of providers) {
        expect(manager.listSessions(p.provider)).toHaveLength(1);
      }
    });

    it('should return independent status after revoking sessions', () => {
      manager.registerApiKey('github', 'ghp_test');
      manager.createSession('google', makeToken({ provider: 'google' }));

      let status = manager.getStatus();
      expect(status.find((s) => s.provider === 'github')!.connected).toBe(true);
      expect(status.find((s) => s.provider === 'google')!.connected).toBe(true);

      manager.revokeAllSessions();

      status = manager.getStatus();
      expect(status.find((s) => s.provider === 'github')!.connected).toBe(true); // still has API key
      expect(status.find((s) => s.provider === 'google')!.connected).toBe(false); // sessions revoked
    });
  });
});
