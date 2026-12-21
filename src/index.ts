import { createInterface } from 'node:readline';
import type { ModelMessage } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import CliTable3 from 'cli-table3';
import ora from 'ora';
import { config, DEEPSEEK_API_KEY, GITHUB_PERSONAL_ACCESS_TOKEN } from './config';
import { MCPClient, ToolRegistry, tools } from './tools';
import { runTurn } from './agent/turn';
import { VERSION } from './version';
import { createMockModel } from './mock-model';
import { ToolSearch } from './tools/ToolSearch';
import { SessionStore } from './session/store';
import {
  coreRules,
  deferredTools,
  PromptBuilder,
  type PromptContext,
  sessionContext,
  toolGuide,
} from './context/prompt-builder';
import { applyCompaction } from './context/compressor';
import { applyDefense, TokenTracker } from './context/defense';
import { UsageTracker } from './usage/tracker';
import { type CommandContext, createDispatcher } from './commands/command';
import { contextCommands } from './commands/context';
import { debugCommands } from './commands/debug';
import { MemoryStore } from './memory/store';
import { createMemoryTool } from './tools/Memory';
import { memoryCommands } from './commands/memory';
import { dreamCommands } from './commands/dream';
import { memoryContext, ragContext, skillContext } from './context/prompt-pipes';
import { BasicVectorStore, SqliteVectorStore, type VectorStore } from './rag/store';
import {
  createDashScopeEmbedder,
  createMockEmbedder,
  DASHSCOPE_EMBEDDING_MODEL,
  MOCK_EMBEDDING_MODEL,
} from './rag/embedder';
import { createRagTools } from './tools/Rag';
import { ragCommands } from './commands/rag';
import { SkillLoader } from './skills/loader';
import { createSkillCommands } from './commands/skill';
import { type PluginDefinition, PluginManager, supabasePlugin } from './plugins';
import { createPluginCommands } from './commands/plugin';
import { createShutdown } from './shutdown';

// 创建 OpenAI 实例
const deepseek = createOpenAI({
  baseURL: 'https://api.deepseek.com',
  apiKey: DEEPSEEK_API_KEY,
});

// 创建聊天模型实例
const model = DEEPSEEK_API_KEY ? deepseek.chat('deepseek-flash') : createMockModel();

// 注册工具
const registry = new ToolRegistry();
registry.register(...tools, ToolSearch(registry)); // ToolSearch 需要访问 registry，所以放在最后注册

// ---- Init MemoryStore and register MemoryTool ----
const memoryStore = new MemoryStore('.');
memoryStore.init();
registry.register(createMemoryTool(memoryStore));

// ---- Init VectorStore and register RagTools ----
const { baseURL: dashscopeBaseURL, apiKey: dashscopeApiKey } = config.dashscope;
const useDashScope = Boolean(dashscopeBaseURL && dashscopeApiKey);
const embedFn = useDashScope
  ? createDashScopeEmbedder(dashscopeBaseURL, dashscopeApiKey)
  : createMockEmbedder();
const embeddingModel = useDashScope ? DASHSCOPE_EMBEDDING_MODEL : MOCK_EMBEDDING_MODEL;
const vectorStore: VectorStore =
  config.ragStoreMode === 'sqlite'
    ? new SqliteVectorStore(config.ragStorePath, embeddingModel)
    : new BasicVectorStore();
registry.register(...createRagTools(vectorStore, embedFn));

// ---- Init SkillLoader and load skills ----
const skillLoader = new SkillLoader('.');
const loadedSkills = skillLoader.load();
const activeSkills = new Set<string>();

// ---- Init PluginManager and available plugins ----
const pluginManager = new PluginManager(registry);
const availablePlugins = new Map<string, PluginDefinition>([['supabase', supabasePlugin]]);

const shutdown = createShutdown([
  { name: 'plugins', run: () => pluginManager.unloadAll() },
  { name: 'MCP', run: () => registry.closeAllMCP() },
  { name: 'vector store', run: () => vectorStore.close?.() },
]);

let cli: ReturnType<typeof createInterface> | undefined;
let shuttingDown = false;

function logShutdownError(err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`清理失败: ${msg}`);
  process.exitCode = 1;
}

function closeApplication(signal?: 'SIGINT' | 'SIGTERM'): Promise<void> {
  shuttingDown = true;
  if (signal === 'SIGINT') process.exitCode = 130;
  if (signal === 'SIGTERM') process.exitCode = 143;
  cli?.close();
  cli = undefined;
  return shutdown();
}

function handleSignal(signal: 'SIGINT' | 'SIGTERM'): void {
  if (shuttingDown) return;
  console.log(`\n收到 ${signal}，正在关闭...`);
  void closeApplication(signal).catch(logShutdownError);
}

function handleFatal(error: unknown): void {
  const msg = error instanceof Error ? error.message : String(error);
  if (shuttingDown) {
    console.error(`关闭过程中出现异常: ${msg}`);
    return;
  }
  console.error(`未处理的异常: ${msg}`);
  process.exitCode = 1;
  void closeApplication().catch(logShutdownError);
}

process.once('SIGINT', () => handleSignal('SIGINT'));
process.once('SIGTERM', () => handleSignal('SIGTERM'));
process.once('uncaughtException', handleFatal);
process.once('unhandledRejection', handleFatal);

async function connectMCP() {
  let canSpawn = true;
  try {
    const { execSync } = await import('node:child_process');
    execSync('echo test', { stdio: 'ignore' });
  } catch {
    canSpawn = false;
  }

  if (GITHUB_PERSONAL_ACCESS_TOKEN && canSpawn) {
    const spinner = ora('正在连接 GitHub MCP Server...').start();
    console.log('\n连接 GitHub MCP Server...');
    try {
      const client = new MCPClient('npx', ['-y', '@modelcontextprotocol/server-github'], {
        GITHUB_PERSONAL_ACCESS_TOKEN,
      });
      const tools = await registry.registerMCPServer('github', client);
      spinner.succeed(`成功连接 GitHub MCP Server，注册了 ${tools.length} 个工具`);
      return;
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      spinner.fail(`连接 GitHub MCP Server 失败: ${errMsg}`);
    } finally {
      spinner.stop();
    }
  }

  if (!GITHUB_PERSONAL_ACCESS_TOKEN) {
    console.log('\n未配置 GITHUB_PERSONAL_ACCESS_TOKEN，使用 Mock MCP');
  }
}

function printTools(): void {
  const table = new CliTable3({
    head: ['工具名称', '类型', '并发', '只读', '延迟加载'],
    style: {
      border: ['hex(#FFD700)'],
      head: ['hex(#FFA500)', 'italic'],
    },
  });

  for (const tool of registry.getAll()) {
    const isMCP = tool.name.startsWith('mcp__');
    table.push([
      tool.name,
      isMCP ? 'MCP' : '内置',
      tool.isConcurrencySafe ? '可并发' : '串行',
      tool.isReadOnly ? '只读' : '读写',
      tool.shouldDefer ? '✅' : '❌',
    ]);
  }

  const allCount = registry.getAll().length;
  const activeTools = registry.getActiveTools();
  const estimate = registry.countTokenEstimate();

  console.log(`\nAgent Tools：`);
  console.log(table.toString());
  console.log(`  全部工具: ${allCount} 个`);
  console.log(`  活跃工具: ${activeTools.length} 个（非延迟）`);
  console.log(`  延迟工具: ${allCount - activeTools.length} 个`);
  console.log(`  Token 估算: ~${estimate.active} (活跃) + ~${estimate.deferred} (延迟)`);
}

const dispatch = createDispatcher([
  ...contextCommands,
  ...debugCommands,
  ...memoryCommands,
  ...dreamCommands,
  ...ragCommands,
  ...createSkillCommands(skillLoader, activeSkills),
  ...createPluginCommands(pluginManager, availablePlugins),
]);

async function main() {
  await connectMCP();

  // 启动时自动加载插件
  console.log('  加载插件...');
  for (const [name, def] of availablePlugins) {
    try {
      const tools = await pluginManager.load(def);
      console.log(`  ✓ ${name} — ${tools.length} 个工具`);
    } catch {
      console.log(`  ✗ ${name} — 加载失败`);
    }
  }

  printTools();

  // Session 持久化
  const isContinue = process.argv.includes('--continue');
  const sessionId = 'default';
  const sessionStore = new SessionStore(sessionId);
  const timestamps = new Map<number, number>();
  const tokenTracker = new TokenTracker();
  const usageTracker = new UsageTracker('.usage/today.jsonl');

  let summary = '';
  let messages: ModelMessage[] = [];

  if (isContinue && sessionStore.exists()) {
    messages = sessionStore.load();
    console.log(`\n[Session] 恢复会话，${messages.length} 条历史消息`);
  } else {
    console.log(`\n[Session] 新会话`);
  }

  // Apply defense to messages (truncate tool results, prune old messages, estimate tokens)
  const defense = applyDefense(messages, timestamps);
  tokenTracker.replaceMessages(messages, defense.messages);
  messages = defense.messages;

  // Apply compaction to messages (microcompact, summarize) before bootstrapping the agent loop
  const compacted = await applyCompaction(messages, { model, existingSummary: summary });
  messages = compacted.messages;
  summary = compacted.summary;

  // Prompt Pipe 组装 system prompt
  const builder = new PromptBuilder()
    .pipe('coreRules', coreRules())
    .pipe('toolGuide', toolGuide())
    .pipe('deferredTools', deferredTools())
    .pipe('memoryContext', memoryContext(memoryStore))
    .pipe('ragContext', ragContext(vectorStore))
    .pipe('skillContext', skillContext(skillLoader, activeSkills))
    .pipe('sessionContext', sessionContext());

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  cli = rl;
  rl.on('SIGINT', () => handleSignal('SIGINT'));
  rl.on('close', () => {
    if (shuttingDown) return;
    cli = undefined;
    shuttingDown = true;
    void shutdown().catch(logShutdownError);
  });

  function makePromptCtx(): PromptContext {
    return {
      toolCount: registry.getActiveTools().length,
      deferredToolSummary: registry.getDeferredToolSummary(),
      sessionMessageCount: messages.length,
      sessionId,
    };
  }

  function ask() {
    rl.question('\nYou: ', async (input) => {
      const trimmed = input.trim();

      // 退出条件。如果用户输入 "/exit" 或者直接按回车，则退出程序。
      if (!trimmed || trimmed === '/exit' || trimmed === 'exit') {
        console.log('Bye!');
        await closeApplication();
        return;
      }

      const ctx: CommandContext = {
        get messages() {
          return messages;
        },
        set messages(value) {
          messages = value;
        },
        get summary() {
          return summary;
        },
        set summary(value) {
          summary = value;
        },
        timestamps,
        registry,
        builder,
        usageTracker,
        tokenTracker,
        sessionStore,
        memoryStore,
        vectorStore,
        skillLoader,
        activeSkills,
        model,
        makePromptCtx,
        ask,
      };
      const handled = dispatch(trimmed, ctx);
      if (handled === 'async') return;
      if (handled) {
        ask();
        return;
      }

      await runTurn(ctx, trimmed);

      // 继续提问
      ask();
    });
  }

  console.log(`Super Agent v${VERSION}`);
  console.log('快捷命令：');
  console.log('  /context                 — 终端里看 context 占用矩阵（参考 Claude Code）');
  console.log('  /usage                   — 累计 token 用量、cache 命中率、节省金额');
  console.log('  /compact                 — 立即执行 microcompact 与 LLM 摘要压缩');
  console.log('  /cache off               — 关闭 cache 模拟，对比开 vs 关的成本差');
  console.log('  /cache on                — 重新开启 cache 模拟');
  console.log('  /memory                  — 查看所有记忆');
  console.log('  /memory search           — 搜索记忆');
  console.log('  /memory lint             — 扫描记忆库');
  console.log('  /dream                   — 记忆整理（lint → 清理 → 合并 → 报告）');
  console.log('  /rag                     — 查看知识库状态');
  console.log('  /rag ingest <path>       — 导入文档到知识库');
  console.log('  /skill                   — 查看所有可用的 skill');
  console.log('  /skill list              — 列出所有可用的 skill');
  console.log('  /skill load <name>       — 加载指定的 skill');
  console.log('  /skill unload <name>     — 卸载指定的 skill');
  console.log('  /<skill-name>            — 调用指定的 skill');
  console.log('  /plugin                  — 查看插件状态');
  console.log('  /plugin load <name>      — 加载插件');
  console.log('  /plugin unload <name>    — 卸载插件');
  console.log('  /status                  — 当前消息数和 token 估算');
  console.log('  /exit                    — 退出程序');
  console.log('');

  const pluginList = pluginManager.list();
  if (pluginList.length > 0) {
    console.log(`  已加载 ${pluginList.length} 个插件：`);
    for (const p of pluginList) {
      console.log(`    ${p.name} — ${p.tools.join(', ')}`);
    }
    console.log('');
  }

  if (loadedSkills.length > 0) {
    console.log(`  发现 ${loadedSkills.length} 个 skill：`);
    for (const s of loadedSkills) console.log(`    /${s.name} — ${s.description}`);
    console.log('');
  }

  ask();
}

main().catch((err) => {
  const errMsg = err instanceof Error ? err.message : String(err);
  console.error(`启动失败: ${errMsg}`);
  process.exitCode = 1;
  void closeApplication().catch(logShutdownError);
});
