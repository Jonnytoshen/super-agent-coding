import { type ModelMessage } from 'ai';
import { applyDefense, estimateMessageTokens } from '../context/defense';
import { setCacheEnabled } from '../mock-model';
import { type CommandHandler } from './command';
import { type StepUsage } from '../usage/tracker';

export const debugCommands: CommandHandler[] = [
  (cmd, ctx) => {
    if (cmd !== '/sim') return false;
    const now = Date.now();
    console.log('\n[模拟] 注入 20 条历史消息（含大量工具结果）...');

    function addMessage(idx: number, message: ModelMessage, timestamp: number): void {
      const tokens = estimateMessageTokens([message]);
      // 模拟历史里的 assistant 消息是模型输出，其余消息（user / tool）是模型输入。
      const usage: StepUsage = {
        inputTokens: message.role === 'assistant' ? 0 : tokens,
        outputTokens: message.role === 'assistant' ? tokens : 0,
        // 注入历史不是真实请求，不模拟 prompt cache 的读写。
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
      };
      ctx.messages.push(message);
      ctx.timestamps.set(idx, timestamp);
      ctx.tokenTracker.addMessage(message);
      ctx.usageTracker.record(ctx.model.modelId, usage);
    }

    for (let i = 0; i < 5; i++) {
      const age = (20 - i * 4) * 60 * 1000;
      const idx = ctx.messages.length;
      addMessage(
        idx,
        { role: 'user', content: `第 ${i + 1} 轮：帮我读文件 file-${i}.ts` },
        now - age,
      );
      addMessage(
        idx + 1,
        {
          role: 'assistant',
          content: [
            {
              type: 'tool-call' as const,
              toolCallId: `sim-${i}`,
              toolName: 'read_file',
              input: { path: `file-${i}.ts` },
            },
          ],
        },
        now - age,
      );
      const bigContent =
        `// file-${i}.ts\n` + 'export function handler() {\n  // ...\n}\n'.repeat(200);
      addMessage(
        idx + 2,
        {
          role: 'tool',
          content: [
            {
              type: 'tool-result' as const,
              toolCallId: `sim-${i}`,
              toolName: 'read_file',
              output: { type: 'text', value: bigContent },
            },
          ],
        },
        now - age,
      );
      addMessage(
        idx + 3,
        {
          role: 'assistant',
          content: [{ type: 'text' as const, text: `文件 file-${i}.ts 的内容已读取。` }],
        },
        now - age,
      );
    }
    console.log(
      `[模拟完成] ${ctx.messages.length} 条消息, ~${estimateMessageTokens(ctx.messages)} tokens\n`,
    );
    return true;
  },

  (cmd, ctx) => {
    if (cmd !== '/defend') return false;
    console.log('\n--- 执行三层防线 ---');
    const before = estimateMessageTokens(ctx.messages);
    const def = applyDefense(ctx.messages, ctx.timestamps);
    ctx.tokenTracker.replaceMessages(ctx.messages, def.messages);
    ctx.messages = def.messages;
    console.log(`  [Layer 2] 截断: ${def.truncated} 条, 预算清理: ${def.compacted} 条`);
    console.log(`  [Layer 3] 软修剪: ${def.softPruned}, 硬清除: ${def.hardPruned}`);
    console.log(
      `  [结果] ~${before} → ~${def.tokenEstimate} tokens (节省 ${before - def.tokenEstimate})\n`,
    );
    return true;
  },

  (cmd, ctx) => {
    if (cmd !== '/status') return false;
    const tokens = estimateMessageTokens(ctx.messages);
    console.log(`\n[状态] ${ctx.messages.length} 条消息, ~${tokens} tokens\n`);
    return true;
  },

  (cmd) => {
    if (cmd === '/cache off') {
      setCacheEnabled(false);
      console.log('\n  已关闭 cache 模拟\n');
      return true;
    }
    if (cmd === '/cache on') {
      setCacheEnabled(true);
      console.log('\n  已开启 cache 模拟\n');
      return true;
    }
    return false;
  },
];
