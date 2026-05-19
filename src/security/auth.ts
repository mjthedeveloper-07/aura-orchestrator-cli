import { v4 as uuid } from 'uuid';
import { SecurityContext, AuditEntry, SecretEntry } from '../types.js';
import { EventBus } from '../events/bus.js';
import { txt } from '../cli/ui/theme.js';

export class SecurityManager {
  private sessions: Map<string, SecurityContext> = new Map();
  private auditLog: AuditEntry[] = [];
  private secrets: Map<string, SecretEntry> = new Map();
  private eventBus: EventBus;
  private maxAuditEntries: number = 10000;

  constructor() {
    this.eventBus = EventBus.getInstance();
  }

  async createSession(permissions: string[], roles: string[], userId?: string): Promise<SecurityContext> {
    const session: SecurityContext = {
      sessionId: uuid(),
      userId,
      permissions,
      roles,
      authenticated: true,
      tokenExpiresAt: Date.now() + 3600000, // 1 hour
    };
    this.sessions.set(session.sessionId, session);

    await this.audit('session.create', 'system', 'session', 'success', `Session created for ${userId || 'anonymous'}`);
    return session;
  }

  validateSession(sessionId: string): SecurityContext | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    if (session.tokenExpiresAt && Date.now() > session.tokenExpiresAt) {
      this.sessions.delete(sessionId);
      return null;
    }
    return session;
  }

  hasPermission(sessionId: string, permission: string): boolean {
    const session = this.validateSession(sessionId);
    return session ? session.permissions.includes(permission) : false;
  }

  hasRole(sessionId: string, role: string): boolean {
    const session = this.validateSession(sessionId);
    return session ? session.roles.includes(role) : false;
  }

  async revokeSession(sessionId: string): Promise<void> {
    this.sessions.delete(sessionId);
    await this.audit('session.revoke', 'system', 'session', 'success', 'Session revoked');
  }

  // ─── Secrets Management ─────────────────────────────────────────────────

  async setSecret(key: string, value: string, allowedAgents: string[] = []): Promise<void> {
    this.secrets.set(key, {
      key,
      value,
      encrypted: true,
      created: Date.now(),
      allowedAgents,
    });
    await this.audit('secrets.set', 'system', 'secrets', 'success', `Secret '${key}' stored`);
  }

  getSecret(key: string, agentId?: string): string | null {
    const secret = this.secrets.get(key);
    if (!secret) return null;
    if (secret.allowedAgents.length > 0 && agentId && !secret.allowedAgents.includes(agentId)) {
      return null;
    }
    return secret.value;
  }

  async deleteSecret(key: string): Promise<void> {
    this.secrets.delete(key);
    await this.audit('secrets.delete', 'system', 'secrets', 'success', `Secret '${key}' deleted`);
  }

  // ─── Audit System ───────────────────────────────────────────────────────

  async audit(
    action: string,
    actor: string,
    resource: string,
    result: AuditEntry['result'],
    details?: string,
    severity: AuditEntry['severity'] = 'info'
  ): Promise<void> {
    const entry: AuditEntry = {
      id: uuid(),
      timestamp: Date.now(),
      action,
      actor,
      resource,
      result,
      details,
      severity,
    };

    this.auditLog.push(entry);
    if (this.auditLog.length > this.maxAuditEntries) {
      this.auditLog.shift();
    }

    if (severity === 'critical') {
      await this.eventBus.emit('security:alert', entry, 'security', 'high');
    }
  }

  getAuditLog(limit: number = 100, severity?: AuditEntry['severity']): AuditEntry[] {
    let entries = this.auditLog;
    if (severity) {
      entries = entries.filter((e) => e.severity === severity);
    }
    return entries.slice(-limit);
  }

  getStats(): { activeSessions: number; auditEntries: number; secretsCount: number } {
    return {
      activeSessions: this.sessions.size,
      auditEntries: this.auditLog.length,
      secretsCount: this.secrets.size,
    };
  }
}
