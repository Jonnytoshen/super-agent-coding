import type { ToolDefinition } from '../tools';

export interface PluginConfig {
  [key: string]: string | number | boolean;
}

/**
 * PluginApi 是插件与宿主应用交互的约定入口，由宿主统一管理工具注册、配置读取和日志输出。
 * 注意：插件是受信任的进程内代码，这个 TypeScript 接口不是安全沙箱，不能阻止插件访问 Node.js 或宿主模块。
 * 若未来加载第三方插件，需要另行提供进程/沙箱隔离与权限控制。
 */
export interface PluginApi {
  registerTools(tools: ToolDefinition[]): void;
  getConfig(): PluginConfig;
  log(message: string): void;
}

/**
 * Plugin 定义接口，描述了插件的基本信息和生命周期方法。
 * `activate` 和 `destroy` 构成了一个最小生命周期：加载时初始化、卸载时清理。数据库连接池、WebSocket 长连接、
 * 定时器——这些资源都需要在 Plugin 卸载时释放干净，否则就是内存泄漏。
 */
export interface PluginDefinition {
  name: string;
  version: string;
  description: string;
  config?: PluginConfig;

  activate(api: PluginApi): Promise<void> | void;
  destroy?(): Promise<void> | void;
}
