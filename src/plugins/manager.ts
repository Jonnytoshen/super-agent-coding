import type { ToolRegistry, ToolDefinition } from '../tools';
import type { PluginDefinition, PluginConfig, PluginApi } from './types';

interface LoadedPlugin {
  definition: PluginDefinition;
  tools: string[];
  revoke: () => void;
}

/**
 * PluginManager 管理 Plugin 的加载/卸载、给每个 Plugin 构造隔离的 PluginApi、处理工具名冲突、保证
 * 一个 Plugin 挂掉了不影响其它 Plugin。
 *
 * **设计决策：**
 *
 * - 工具名前缀防冲突：每个插件都有独立的命名空间，工具名通过 `${插件名}__${工具名}` 前缀避免冲突。
 * - 环境变量解析：插件配置中的 `${ENV_VAR}` 会被解析为对应的环境变量值。
 * - 错误隔离：插件的异常不会影响其它插件的运行。生产环境里一个 Plugin 挂了不能把整个 Agent 拉下水。
 *
 */
export class PluginManager {
  private plugins = new Map<string, LoadedPlugin>();
  private registry: ToolRegistry;

  constructor(registry: ToolRegistry) {
    this.registry = registry;
  }

  async load(definition: PluginDefinition, config?: PluginConfig): Promise<string[]> {
    if (this.plugins.has(definition.name)) {
      throw new Error(`插件 "${definition.name}" 已加载`);
    }

    const resolvedConfig = this.resolveEnvVars({
      ...definition.config,
      ...config,
    });

    const registeredTools: string[] = [];
    let active = true;

    const api: PluginApi = {
      registerTools: (tools: ToolDefinition[]) => {
        if (!active) {
          throw new Error(`插件 "${definition.name}" 已停用，不能再注册工具`);
        }
        for (const tool of tools) {
          const prefixedName = `${definition.name}__${tool.name}`;
          const prefixedTool: ToolDefinition = {
            ...tool,
            name: prefixedName,
            description: `[Plugin:${definition.name}] ${tool.description}`,
          };
          this.registry.register(prefixedTool);
          registeredTools.push(prefixedName);
        }
      },
      getConfig: () => resolvedConfig,
      log: (message: string) => {
        console.log(`  [plugin:${definition.name}] ${message}`);
      },
    };

    try {
      await definition.activate(api);
    } catch (err) {
      active = false;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`  [plugin:${definition.name}] 激活失败: ${msg}`);
      await this.destroyPlugin(definition);
      for (const toolName of registeredTools) {
        this.registry.unregister(toolName);
      }
      throw err;
    }

    this.plugins.set(definition.name, {
      definition,
      tools: registeredTools,
      revoke: () => {
        active = false;
      },
    });

    return registeredTools;
  }

  async unload(name: string): Promise<boolean> {
    const plugin = this.plugins.get(name);
    if (!plugin) return false;

    plugin.revoke();
    await this.destroyPlugin(plugin.definition);

    for (const toolName of plugin.tools) {
      this.registry.unregister(toolName);
    }

    this.plugins.delete(name);
    return true;
  }

  private async destroyPlugin(definition: PluginDefinition): Promise<void> {
    if (!definition.destroy) return;
    try {
      await definition.destroy();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`  [plugin:${definition.name}] destroy 出错: ${msg}`);
    }
  }

  async unloadAll(): Promise<void> {
    const names = Array.from(this.plugins.keys());
    for (const name of names) {
      await this.unload(name);
    }
  }

  get(name: string): LoadedPlugin | undefined {
    return this.plugins.get(name);
  }

  list(): Array<{ name: string; version: string; description: string; tools: string[] }> {
    return Array.from(this.plugins.values()).map((p) => ({
      name: p.definition.name,
      version: p.definition.version,
      description: p.definition.description,
      tools: p.tools,
    }));
  }

  private resolveEnvVars(config: PluginConfig): PluginConfig {
    const resolved: PluginConfig = {};
    for (const [key, value] of Object.entries(config)) {
      if (typeof value === 'string' && value.startsWith('${') && value.endsWith('}')) {
        const envKey = value.slice(2, -1);
        resolved[key] = process.env[envKey] || '';
      } else {
        resolved[key] = value;
      }
    }
    return resolved;
  }
}
