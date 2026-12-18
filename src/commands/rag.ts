import type { CommandHandler } from './command';

export const ragCommands: CommandHandler[] = [
  (cmd, ctx) => {
    if (cmd !== '/rag') return false;
    const vs = ctx.vectorStore;
    console.log(`\n[知识库] ${vs.size()} 个片段`);
    const sources = vs.sources();
    if (sources.length > 0) console.log(`  来源: ${sources.join(', ')}`);
    console.log('');
    return true;
  },

  (cmd, ctx) => {
    if (!cmd.startsWith('/rag ingest ')) return false;
    const path = cmd.slice('/rag ingest '.length).trim();
    const ragIngestTool = ctx.registry.getActiveTools().find((t) => t.name === 'rag_ingest');
    if (!path || !ragIngestTool) {
      console.log(`\n  ${path ? '未找到 rag_ingest 工具' : '用法: /rag ingest <path>'}\n`);
      return true;
    }
    console.log(`\n[导入] 正在处理 ${path}...`);
    ragIngestTool
      .execute({ path })
      .then((result) => console.log(`  ${result}\n`))
      .catch((e: unknown) => console.log(`  导入失败: ${(e as Error).message}\n`))
      .finally(() => ctx.ask());
    return 'async';
  },
];
