// ═══════════════════════════════════════════════════════════════════════════
// AURA — MCP Server
// Exposes AURA tools and capabilities via Model Context Protocol
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { EventBus } from '../events/bus.js';
import { AgentManager } from '../agents/manager.js';
import { MemoryStore } from '../memory/store.js';
import { txt } from '../cli/ui/theme.js';
import {
  MCPToolDefinition, MCPRequest, MCPResponse,
  MCPConnectorConfig, MCPConnectorInterface, MCPServiceCategory,
} from './types.js';
import { SocialMediaConnector } from './connectors/social-media.js';
import { MarketingConnector } from './connectors/marketing.js';
import { DesignConnector } from './connectors/design.js';

export class MCPServer {
  private connectors: Map<string, MCPConnectorInterface> = new Map();
  private eventBus: EventBus;
  private agentManager: AgentManager;
  private memory: MemoryStore;
  private port: number;
  private running: boolean = false;

  constructor(
    agentManager: AgentManager,
    memory: MemoryStore,
    port: number = 3100
  ) {
    this.agentManager = agentManager;
    this.memory = memory;
    this.port = port;
    this.eventBus = EventBus.getInstance();
    this.registerConnectors();
  }

  /**
   * Register all built-in MCP connectors
   */
  private registerConnectors(): void {
    this.connectors.set('social-media', new SocialMediaConnector({
      id: 'social-media-mcp',
      name: 'Social Media MCP Connector',
      category: 'social-media',
      enabled: true,
      timeout: 30000,
      retryCount: 2,
      rateLimit: 60,
    }));

    this.connectors.set('marketing', new MarketingConnector({
      id: 'marketing-mcp',
      name: 'Marketing MCP Connector',
      category: 'marketing',
      enabled: true,
      timeout: 30000,
      retryCount: 2,
      rateLimit: 60,
    }));

    this.connectors.set('design', new DesignConnector({
      id: 'design-mcp',
      name: 'Design MCP Connector',
      category: 'design',
      enabled: true,
      timeout: 30000,
      retryCount: 2,
      rateLimit: 60,
    }));

    this.log('info', `Registered ${this.connectors.size} MCP connectors`);
  }

  /**
   * Start the MCP server
   */
  async start(): Promise<void> {
    if (this.running) {
      this.log('warn', 'MCP Server already running');
      return;
    }

    this.running = true;
    this.log('info', `MCP Server ready on port ${this.port}`);
    this.log('info', `${this.listTools().length} tools available across ${this.connectors.size} connectors`);
  }

  /**
   * Stop the MCP server
   */
  async stop(): Promise<void> {
    this.running = false;
    this.log('info', 'MCP Server stopped');
  }

  /**
   * Execute a tool via the appropriate connector
   */
  async executeTool(request: MCPRequest): Promise<MCPResponse> {
    const startTime = Date.now();

    if (!this.running) {
      return { id: request.id, status: 'failure', data: null, error: 'MCP Server not running', duration: 0 };
    }

    // Find which connector handles this tool
    for (const [, connector] of this.connectors) {
      const tool = connector.tools.find(t => t.name === request.tool);
      if (tool) {
        try {
          const response = await connector.execute(request);
          response.id = request.id;
          response.duration = Date.now() - startTime;

          // Log to memory
          await this.memory.store(
            { tool: request.tool, params: request.parameters, status: response.status },
            'short-term',
            { tags: ['mcp', request.tool], importance: 3, agentId: 'mcp-server' }
          );

          return response;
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
    }

    return {
      id: request.id,
      status: 'failure',
      data: null,
      error: `Tool "${request.tool}" not found. Available: ${this.listTools().join(', ')}`,
      duration: Date.now() - startTime,
    };
  }

  /**
   * List all available tools
   */
  listTools(): string[] {
    const tools: string[] = [];
    for (const [, connector] of this.connectors) {
      tools.push(...connector.tools.map(t => t.name));
    }
    return tools;
  }

  /**
   * Get tool definitions
   */
  getToolDefinitions(): MCPToolDefinition[] {
    const definitions: MCPToolDefinition[] = [];
    for (const [, connector] of this.connectors) {
      definitions.push(...connector.tools);
    }
    return definitions;
  }

  /**
   * Get a specific connector
   */
  getConnector(id: string): MCPConnectorInterface | undefined {
    return this.connectors.get(id);
  }

  /**
   * Register a custom connector
   */
  registerConnector(connector: MCPConnectorInterface): void {
    this.connectors.set(connector.config.id, connector);
    this.log('info', `Registered connector: ${connector.config.name} (${connector.tools.length} tools)`);
  }

  /**
   * Test all connector connections
   */
  async testConnections(): Promise<{ id: string; name: string; connected: boolean; error?: string }[]> {
    const results: { id: string; name: string; connected: boolean; error?: string }[] = [];
    for (const [, connector] of this.connectors) {
      try {
        const connected = await connector.testConnection();
        results.push({ id: connector.config.id, name: connector.config.name, connected });
      } catch (err) {
        results.push({ id: connector.config.id, name: connector.config.name, connected: false, error: (err as Error).message });
      }
    }
    return results;
  }

  /**
   * Get connector status summary
   */
  getStatus(): { running: boolean; connectorCount: number; toolCount: number; connectors: { id: string; name: string; category: string; enabled: boolean }[] } {
    return {
      running: this.running,
      connectorCount: this.connectors.size,
      toolCount: this.listTools().length,
      connectors: Array.from(this.connectors.values()).map(c => ({
        id: c.config.id,
        name: c.config.name,
        category: c.config.category,
        enabled: c.config.enabled,
      })),
    };
  }

  isRunning(): boolean {
    return this.running;
  }

  private log(level: string, message: string): void {
    const prefix = '[mcp]';
    if (level === 'error') console.error(`  ${txt.error('✗')} ${txt.dim(prefix)} ${message}`);
    else if (level === 'warn') console.warn(`  ${txt.warning('⚠')} ${txt.dim(prefix)} ${message}`);
    else console.log(`  ${txt.success('✓')} ${txt.dim(prefix)} ${message}`);
  }
}
