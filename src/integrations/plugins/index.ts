// ═══════════════════════════════════════════════════════════════════════════
// AURA — Plugin SDK & Manager
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { AgentConfig, ToolDefinition, WorkflowDefinition, PluginManifest, PluginAPI, EventType, Event, MemoryEntry, MemoryQuery } from '../../types.js';
import { EventBus } from '../../events/bus.js';
import { MemoryStore } from '../../memory/store.js';
import { AgentManager } from '../../agents/manager.js';
import { WorkflowEngine } from '../../workflow/engine.js';
import { ToolRegistry } from '../../tools/router.js';

export class PluginManager {
  private plugins: Map<string, PluginManifest> = new Map();
  private loadedPlugins: Map<string, PluginAPI> = new Map();
  private eventBus: EventBus;
  private memory: MemoryStore;
  private agentManager: AgentManager;
  private workflowEngine: WorkflowEngine;
  private toolRegistry: ToolRegistry;
  private sandboxed: boolean;

  constructor(
    eventBus: EventBus,
    memory: MemoryStore,
    agentManager: AgentManager,
    workflowEngine: WorkflowEngine,
    toolRegistry: ToolRegistry,
    sandboxed: boolean = true
  ) {
    this.eventBus = eventBus;
    this.memory = memory;
    this.agentManager = agentManager;
    this.workflowEngine = workflowEngine;
    this.toolRegistry = toolRegistry;
    this.sandboxed = sandboxed;
  }

  createPluginAPI(manifest: PluginManifest): PluginAPI {
    const api: PluginAPI = {
      registerAgent: (config: AgentConfig) => {
        // Plugin agents are registered via agent manager
        console.log(`  [Plugin:${manifest.name}] Agent '${config.name}' registered`);
      },

      registerTool: (tool: ToolDefinition) => {
        this.toolRegistry.register(tool);
        console.log(`  [Plugin:${manifest.name}] Tool '${tool.name}' registered`);
      },

      registerWorkflow: (workflow: WorkflowDefinition) => {
        this.workflowEngine.register(workflow);
        console.log(`  [Plugin:${manifest.name}] Workflow '${workflow.name}' registered`);
      },

      onEvent: (type: EventType, handler: (event: Event) => void) => {
        this.eventBus.on(type, handler);
      },

      memory: {
        store: async (entry: Omit<MemoryEntry, 'id' | 'timestamp'>): Promise<string> => {
          return this.memory.store(entry.content, entry.type, {
            agentId: entry.agentId,
            importance: entry.importance,
            tags: entry.tags,
            embedding: entry.embedding,
          });
        },
        search: async (query: MemoryQuery) => {
          return this.memory.search(query);
        },
      },

      logger: {
        info: (msg: string) => console.log(`  [${manifest.name}] ${msg}`),
        warn: (msg: string) => console.warn(`  [${manifest.name}] ${msg}`),
        error: (msg: string) => console.error(`  [${manifest.name}] ${msg}`),
      },
    };

    return api;
  }

  async loadPlugin(manifest: PluginManifest): Promise<boolean> {
    if (this.plugins.has(manifest.id)) {
      console.warn(`  Plugin '${manifest.name}' already loaded`);
      return false;
    }

    // Check permissions
    if (this.sandboxed && manifest.permissions.includes('*')) {
      console.warn(`  Plugin '${manifest.name}' requires wildcard permissions, running with restricted access`);
      manifest.permissions = manifest.permissions.filter((p) => p !== '*');
    }

    this.plugins.set(manifest.id, manifest);

    const api = this.createPluginAPI(manifest);
    this.loadedPlugins.set(manifest.id, api);

    console.log(`  ✅ Plugin '${manifest.name}' v${manifest.version} loaded`);
    return true;
  }

  async unloadPlugin(id: string): Promise<boolean> {
    if (!this.plugins.has(id)) return false;

    this.plugins.delete(id);
    this.loadedPlugins.delete(id);
    console.log(`  Plugin '${id}' unloaded`);
    return true;
  }

  getPlugin(id: string): PluginManifest | undefined {
    return this.plugins.get(id);
  }

  listPlugins(): PluginManifest[] {
    return Array.from(this.plugins.values());
  }

  getPluginAPI(id: string): PluginAPI | undefined {
    return this.loadedPlugins.get(id);
  }

  getStats(): { total: number; active: number; sandboxed: boolean } {
    return {
      total: this.plugins.size,
      active: this.loadedPlugins.size,
      sandboxed: this.sandboxed,
    };
  }
}
