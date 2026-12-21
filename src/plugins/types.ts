import type { ToolDefinition } from '../tools';

export interface PluginConfig {
  [key: string]: string | number | boolean;
}

/**
 * PluginApi 是插件与宿主应用交互的唯一入口——Plugin 不直接操作 Agent 内部，而是通过一个受控的 API来交互。
 * Plugin 能做什么、不能做什么，全由这一个 API 层决定。未来想给 Plugin 更多能力（比如注册 Channel、订阅事件），
 * 往 PluginApi 上加方法就行，不用改 Plugin 的接入方式。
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
