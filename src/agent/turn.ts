import type { ModelMessage } from 'ai';
import type { CommandContext } from '../commands/command';
import { agentLoop } from './loop';
import { applyCompaction } from '../context/compressor';
import { applyDefense } from '../context/defense';

/**
 * 执行一轮用户输入：追加消息、上下文防御、Agent 循环、持久化、token 统计与自动压缩。
 * 普通输入和 `/<skill-name>` 共用，保证两条路径的上下文保护一致。
 */
export async function runTurn(ctx: CommandContext, content: string): Promise<void> {
  const userMsg: ModelMessage = { role: 'user', content };
  ctx.messages.push(userMsg);
  ctx.tokenTracker.addMessage(userMsg);
  ctx.timestamps.set(ctx.messages.length - 1, Date.now());
  ctx.sessionStore.append(userMsg);

  // 每轮调用模型前先截断工具结果、裁剪旧消息
  const defense = applyDefense(ctx.messages, ctx.timestamps);
  ctx.tokenTracker.replaceMessages(ctx.messages, defense.messages);
  ctx.messages = defense.messages;

  const currentSystem = ctx.builder.build(ctx.makePromptCtx());
  const beforeLen = ctx.messages.length;

  try {
    await agentLoop(ctx.model, ctx.registry, ctx.messages, currentSystem, ctx.usageTracker);
  } finally {
    // 即使后续请求失败，之前已完成的 assistant/tool 消息也要落盘，否则 --continue 会丢失。
    const now = Date.now();
    for (let i = beforeLen; i < ctx.messages.length; i++) ctx.timestamps.set(i, now);
    ctx.sessionStore.appendAll(ctx.messages.slice(beforeLen));
  }

  const status = ctx.tokenTracker.status;
  console.log(
    `\n[Token Tracker] 当前 token 估算: ${status.tokens} (~${status.percent}% of context window)`,
  );

  const compacted = await applyCompaction(ctx.messages, {
    model: ctx.model,
    existingSummary: ctx.summary,
  });
  ctx.tokenTracker.replaceMessages(ctx.messages, compacted.messages);
  ctx.messages = compacted.messages;
  ctx.summary = compacted.summary;
}
