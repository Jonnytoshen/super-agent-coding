import { type CommandHandler } from './command';
import { DEEPSEEK_API_KEY } from '../config';
import { applyCompaction } from '../context/compressor';
import { buildContextSnapshot, renderContextView, renderUsageView } from '../context/view';

export const contextCommands: CommandHandler[] = [
  (cmd, ctx) => {
    if (cmd !== '/context') return false;
    const SYSTEM = ctx.builder.build(ctx.makePromptCtx());
    const memoryChars = ctx.memoryStore?.buildPromptSection().length ?? 0;
    const skillsChars = ctx.skillLoader.buildPromptSection(ctx.activeSkills)?.length ?? 0;
    const snapshot = buildContextSnapshot({
      modelName: DEEPSEEK_API_KEY ? 'DeepSeek Flash' : 'Mock Model (开发用)',
      modelId: DEEPSEEK_API_KEY ? 'deepseek-flash' : 'mock-model',
      windowTokens: 1_000_000,
      // Skills 已单独计入，从 system prompt 中扣除避免重复统计
      systemPromptChars: SYSTEM.length - skillsChars,
      toolDescriptionChars: ctx.registry
        .getActiveTools()
        .reduce(
          (a, t) =>
            a +
            t.name.length +
            (t.description?.length || 0) +
            JSON.stringify(t.parameters || {}).length,
          0,
        ),
      memoryChars,
      skillsChars,
      messages: ctx.messages,
    });
    console.log(renderContextView(snapshot));
    return true;
  },

  (cmd, ctx) => {
    if (cmd !== '/usage') return false;
    console.log(renderUsageView(ctx.usageTracker));
    return true;
  },

  (cmd, ctx) => {
    if (cmd !== '/compact') return false;

    // 用户手动触发时立即压缩，不等待达到自动压缩阈值。
    void (async () => {
      try {
        const compacted = await applyCompaction(ctx.messages, {
          model: ctx.model,
          existingSummary: ctx.summary,
          threshold: 0,
        });
        ctx.tokenTracker.replaceMessages(ctx.messages, compacted.messages);
        ctx.messages = compacted.messages;
        ctx.summary = compacted.summary;
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.error(`[Compaction] 压缩失败: ${errMsg}`);
      } finally {
        // 异步命令需要自己恢复 REPL 循环。
        ctx.ask();
      }
    })();

    return 'async';
  },
];
