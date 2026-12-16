/**
 * Memory Commands
 *
 * This module defines the command handlers for memory-related commands.
 * The commands include:
 * - /memory: List all memory entries.
 * - /memory search <query>: Search memory entries by name or description.
 */
import type { CommandHandler } from './command';

export const memoryCommands: CommandHandler[] = [
  (cmd, ctx) => {
    if (cmd !== '/memory' && cmd !== 'memory') return false;
    const entries = ctx.memoryStore.list();
    console.log(`\n[记忆系统] 共 ${entries.length} 条记忆`);
    for (const e of entries) console.log(`  [${e.type}] ${e.name} — ${e.description}`);
    console.log('');
    return true;
  },

  (cmd, ctx) => {
    if (!cmd.startsWith('/memory search ')) return false;
    const query = cmd.replace(/^\/memory search |^搜记忆 /, '').trim();
    const results = ctx.memoryStore.search(query, 5);
    if (results.length === 0) {
      console.log(`\n[记忆搜索] 没有找到与 "${query}" 相关的记忆。\n`);
      return true;
    }
    console.log(`\n[BM25 搜索] "${query}" → ${results.length} 条结果：`);
    for (const h of results) {
      console.log(
        `  [score=${h.score.toFixed(2)}] [${h.entry.type}] ${h.entry.name} — ${h.entry.description}`,
      );
    }
    console.log('');
    return true;
  },
];
