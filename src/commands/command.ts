import type { ModelMessage } from 'ai';
import type { ToolRegistry } from '../tools';
import type { PromptBuilder, PromptContext } from '../context/prompt-builder';
import type { UsageTracker } from '../usage/tracker';
import type { SessionStore } from '../session/store';
import type { SafeAny } from '../types';
import type { TokenTracker } from '../context/defense';
import type { LanguageModelV4 } from '@ai-sdk/provider';
import type { MemoryStore } from '../memory/store';
import type { VectorStore } from '../rag/store';
import type { SkillLoader } from '../skills/loader';

/**
 * 命令上下文，包含了执行命令所需的所有信息:
 * - messages
 * - registry
 * - builder
 * 各命令模块只从 `context` 里取自己需要的东西，不用再闭包捕获外层变量。
 */
export interface CommandContext {
  messages: ModelMessage[];
  /** 最近一次压缩生成的对话摘要，供后续压缩合并使用。 */
  summary: string;
  timestamps: Map<number, number>;
  registry: ToolRegistry;
  builder: PromptBuilder;
  usageTracker: UsageTracker;
  tokenTracker: TokenTracker;
  sessionStore: SessionStore;
  memoryStore: MemoryStore;
  vectorStore: VectorStore;
  skillLoader: SkillLoader;
  activeSkills: Set<string>;
  model: LanguageModelV4;
  makePromptCtx: () => PromptContext;
  ask: () => void;
  [key: string]: SafeAny;
}

/**
 * 命令处理器类型定义
 * @param cmd - 命令字符串
 * @param ctx - 命令上下文
 * @returns boolean | 'async'
 * - 返回 `true` 表示命令已处理（同步）。
 * - 返回 `false` 表示不认识这个命令，交给下一个 handler。
 * - 返回 `'async'` 表示命令是异步的（由命令自己决定何时调用 `ctx.ask()` 继续 REPL 循环）。
 */
export type CommandHandler = (cmd: string, ctx: CommandContext) => boolean | 'async';

/**
 * 创建一个命令分发器，将多个命令处理器组合成一个。
 * 分发器会按顺序调用每个处理器，直到有一个处理器返回 `true` 或 `'async'`。
 * 如果所有处理器都返回 `false`，则表示命令未被识别。
 * @param handlers - 命令处理器数组
 * @returns 一个新的命令处理器，负责分发命令给各个处理器。
 */
export function createDispatcher(handlers: CommandHandler[]): CommandHandler {
  return (cmd, ctx) => {
    for (const h of handlers) {
      const result = h(cmd, ctx);
      if (result) return result;
    }
    return false;
  };
}
