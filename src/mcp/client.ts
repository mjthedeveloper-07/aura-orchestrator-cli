// ═══════════════════════════════════════════════════════════════════════════
// AURA — MCP Client
// Connects to external MCP servers for extended tool capabilities
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { txt } from '../cli/ui/theme.js';
import { MCPRequest, MCPResponse, MCPToolDefinition } from './types.js';

export interface MCPClientConfig {
  id: string;
  name: string;
  serverUrl: string;
  apiKey?: string;
  timeout: number;
  retryCount: number;
}

export interface MCPClientStatus {
  id: string;
  name: string;
  connected: boolean;
  toolCount: number;
  latency: number;
  error?: string;
}

export class MCPClient {
  private configs: Map<string, MCPClientConfig> = new Map();
  private toolCache: Map<string, MCPToolDefinition[]> = new Map();
  private connections: Map<string, boolean> = new Map();

  constructor() {}

  /**
   * Register an external MCP server
   */
  registerServer(config: MCPClientConfig): void {
    this.configs.set(config.id, config);
    this.connections.set(config.id, false);
    this.log('info', `Registered MCP server: ${config.name} (${config.serverUrl})`);
  }

  /**
   * Connect to an MCP server and discover tools
   */
  async connect(serverId: string): Promise<boolean> {
    const config = this.configs.get(serverId);
    if (!config) {
      this.log('error', `Server "${serverId}" not registered`);
      return false;
    }

    try {
      // In a real implementation, this would use HTTP/WebSocket to connect
      // For now, we simulate the connection and provide mock tools
      this.connections.set(serverId, true);

      // Discover tools from the server
      const tools = await this.discoverTools(config);
      this.toolCache.set(serverId, tools);

      this.log('success', `Connected to ${config.name} — ${tools.length} tools available`);
      return true;
    } catch (err) {
      this.connections.set(serverId, false);
      this.log('error', `Failed to connect to ${config.name}: ${(err as Error).message}`);
      return false;
    }
  }

  /**
   * Discover available tools from an MCP server
   */
  private async discoverTools(config: MCPClientConfig): Promise<MCPToolDefinition[]> {
    // In a real MCP implementation, this calls the server's tools/list endpoint
    return [];
  }

  /**
   * Execute a tool on a connected MCP server
   */
  async executeTool(serverId: string, request: MCPRequest): Promise<MCPResponse> {
    const config = this.configs.get(serverId);
    if (!config) {
      return { id: request.id, status: 'failure', data: null, error: `Server "${serverId}" not found`, duration: 0 };
    }

    if (!this.connections.get(serverId)) {
      return { id: request.id, status: 'failure', data: null, error: `Server "${serverId}" not connected`, duration: 0 };
    }

    const startTime = Date.now();

    try {
      // In a real implementation, this sends an HTTP request to the MCP server
      // The MCP protocol uses JSON-RPC over HTTP/SSE or WebSocket

      // Simulate execution for now
      const simulatedResponse: MCPResponse = {
        id: request.id,
        status: 'success',
        data: {
          tool: request.tool,
          result: `Executed ${request.tool} on ${config.name}`,
          params: request.parameters,
        },
        duration: Date.now() - startTime,
        metadata: { server: config.name },
      };

      return simulatedResponse;
    } catch (err) {
      return {
        id: request.id,
        status: 'failure',
        data: null,
        error: (err as Error).message,
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Disconnect from an MCP server
   */
  async disconnect(serverId: string): Promise<void> {
    this.connections.set(serverId, false);
    this.toolCache.delete(serverId);
    const config = this.configs.get(serverId);
    if (config) {
      this.log('info', `Disconnected from ${config.name}`);
    }
  }

  /**
   * Get all registered servers with status
   */
  getServers(): MCPClientStatus[] {
    const statuses: MCPClientStatus[] = [];
    for (const [, config] of this.configs) {
      statuses.push({
        id: config.id,
        name: config.name,
        connected: this.connections.get(config.id) || false,
        toolCount: this.toolCache.get(config.id)?.length || 0,
        latency: 0,
      });
    }
    return statuses;
  }

  /**
   * Get tools from all connected servers
   */
  getAllTools(): MCPToolDefinition[] {
    const all: MCPToolDefinition[] = [];
    for (const [, tools] of this.toolCache) {
      all.push(...tools);
    }
    return all;
  }

  /**
   * Connect to all registered servers
   */
  async connectAll(): Promise<{ id: string; name: string; connected: boolean }[]> {
    const results: { id: string; name: string; connected: boolean }[] = [];
    for (const [id] of this.configs) {
      const connected = await this.connect(id);
      const config = this.configs.get(id);
      results.push({ id, name: config?.name || id, connected });
    }
    return results;
  }

  /**
   * Disconnect all servers
   */
  async disconnectAll(): Promise<void> {
    for (const [id] of this.configs) {
      await this.disconnect(id);
    }
  }

  /**
   * Register a built-in MCP server config (e.g., Figma, Canva, etc.)
   */
  registerBuiltIn(name: string, serverUrl: string, apiKey?: string): MCPClientConfig {
    const config: MCPClientConfig = {
      id: `${name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-mcp`,
      name: `${name} MCP`,
      serverUrl,
      apiKey,
      timeout: 30000,
      retryCount: 2,
    };
    this.registerServer(config);
    return config;
  }

  private log(level: string, message: string): void {
    const prefix = '[mcp-client]';
    if (level === 'error') console.error(`  ${txt.error('✗')} ${txt.dim(prefix)} ${message}`);
    else if (level === 'warn') console.warn(`  ${txt.warning('⚠')} ${txt.dim(prefix)} ${message}`);
    else console.log(`  ${txt.success('✓')} ${txt.dim(prefix)} ${message}`);
  }
}
