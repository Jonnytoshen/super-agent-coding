# Super Agent Coding

Step-by-step hands-on training in AI agent development.

这是一个用于学习和演示 Agent Loop 的 TypeScript CLI 项目，当前实现聚焦在：

- 工具调用（Tool Calling）与基于读写锁的并发调度
- 多步推理循环（Agent Loop）与三层稳定性防护
- 上下文管理：三层 Context 防线、自动压缩与 `/context` 视图
- Prompt cache 模拟与 token 用量 / 成本追踪
- 会话持久化与恢复
- 跨会话记忆：Markdown 记忆文件、`memory` 工具与 `/memory` / `/dream` 命令，支持 BM25 搜索与 lint 体检
- 检索增强生成（RAG）：文档分块与 Embedding、向量 + 关键词混合检索、内存 / SQLite 知识库
- Skills：从 `.skills/` 目录渐进式加载技能，按需激活并注入 System Prompt
- Plugins：通过 `PluginApi` 约定动态加载 / 卸载插件，插件工具以 `<插件名>__<工具名>` 命名空间注册到 ToolRegistry
- GitHub MCP 动态工具注册与 `tool_search` 延迟加载

默认使用 DeepSeek 模型；未配置 `DEEPSEEK_API_KEY` 时自动回退到本地 Mock 模型，便于离线演练。

## 核心能力

- 交互式命令行 Agent：流式输出、多轮对话，支持通过 `pnpm continue` 恢复上次会话
- 15 个内置工具 + `tool_search`：覆盖本地文件、代码搜索、Shell、计算、天气、网页检索、跨会话记忆、RAG 知识库与本地预览
- ToolRegistry 读写锁调度：并发安全工具共享锁并行执行，非并发安全工具独占锁串行执行，工具结果按上限截断
- 支持在启动时通过 MCP 动态注册 GitHub 工具，统一纳入 ToolRegistry，退出时自动关闭连接
- 支持基于 Tavily / Serper 的最新信息检索，再用 `web_fetch` 深挖具体页面
- `tool_search` 按精确工具名加载延迟工具定义，支持逗号分隔多个工具名
- Agent Loop 稳定性防护：循环检测、可重试错误的指数退避重试、Token 预算（200,000 tokens）；单次循环最多 30 步
- Context 防线：Token 估算与追踪、超大工具结果截断、TTL 清理；达到窗口 75% 时自动压缩（microcompact + LLM 摘要）
- 跨会话记忆：`memory` 工具支持 save / list / search / read / delete / lint；搜索按 BM25 排序，记忆保存在 `.memory/`，新会话自动加载并注入 System Prompt
- RAG 知识库：`rag_ingest` / `rag_search` 工具与 `/rag` 命令，支持文档分块、DashScope / Mock Embedding、向量 + 关键词混合检索与 MMR 去重；默认内存存储，也可切换为 SQLite（sqlite-vec + FTS5）
- Skills：启动时只加载每个 skill 的 front matter（名称 / 描述 / 适用场景），用 `/skill load <name>` 或 `/<skill-name>` 激活后才把全文注入 System Prompt
- Plugins：`PluginManager` 管理插件生命周期（`activate` / `destroy`），支持 `/plugin load|unload` 运行时热插拔，内置 Supabase 示例插件（无凭据时使用 Mock 数据）
- System Prompt 由 PromptBuilder 按模块组装（核心规则、工具说明、延迟工具列表、记忆上下文、知识库上下文、Skill 上下文、会话上下文）
- Prompt cache 与成本追踪：按步统计 input / output / cache read / cache write，估算模型成本，`/usage` 查看累计与节省金额
- 无 API Key 时自动切换 Mock 模型，支持工具调用、并发、重试、死循环、cache，以及记忆搜索 / lint / dream 与 RAG 导入 / 搜索流程模拟

## 项目结构

```text
.
├── .env.example                 # 环境变量示例
├── app/
│   └── index.html               # 本地预览入口
├── docs/
│   └── development/             # 开发规范、提交规范、发布流程
├── sample-project/              # 供本地搜索 / 读写工具演练的示例项目
├── scripts/
│   └── release.mjs              # 自定义发布脚本
├── src/
│   ├── index.ts                 # CLI 入口与主流程编排
│   ├── agent/
│   │   ├── loop.ts              # Agent 主循环
│   │   ├── loop-detection.ts    # 循环检测
│   │   └── retry.ts             # 重试策略
│   ├── commands/
│   │   ├── command.ts           # 命令上下文与分发器
│   │   ├── context.ts           # /context、/usage、/compact
│   │   ├── debug.ts             # /sim、/defend、/status、/cache
│   │   ├── dream.ts             # /dream 记忆整理
│   │   ├── memory.ts            # /memory、/memory search、/memory lint
│   │   ├── plugin.ts            # /plugin、/plugin load|unload
│   │   ├── rag.ts               # /rag、/rag ingest
│   │   └── skill.ts             # /skill 与 /<skill-name>
│   ├── mock-model.ts            # 本地 Mock 模型与 cache 模拟
│   ├── config.ts                # 环境变量
│   ├── version.ts               # 版本号
│   ├── context/
│   │   ├── defense.ts           # Context 防线（估算 / 截断 / TTL）
│   │   ├── compressor.ts        # microcompact 与 LLM 摘要压缩
│   │   ├── view.ts              # /context 与 /usage 视图
│   │   ├── prompt-builder.ts    # System Prompt 组装
│   │   ├── prompt-pipes.ts      # 记忆 / 知识库上下文注入
│   │   └── tool-result-output.ts
│   ├── usage/
│   │   └── tracker.ts           # token 用量与成本统计
│   ├── session/
│   │   └── store.ts             # 会话 JSONL 持久化
│   ├── skills/
│   │   └── loader.ts            # 解析 .skills/*/SKILL.md 并生成 prompt 段落
│   ├── memory/
│   │   ├── store.ts             # 记忆存储（Markdown 文件与 MEMORY.md 索引）
│   │   ├── search.ts            # BM25 分词与相关性排序
│   │   └── validator.ts         # lint 体检与 TTL 规则
│   ├── plugins/
│   │   ├── index.ts             # 插件模块导出
│   │   ├── types.ts             # PluginDefinition / PluginApi 类型
│   │   ├── manager.ts           # PluginManager：加载 / 卸载 / 命名空间 / 环境变量解析
│   │   └── supabase-plugin.ts   # Supabase 示例插件（list_tables / query / insert）
│   ├── rag/
│   │   ├── chunker.ts           # 文档分块（段落 / 标题 / 句子）
│   │   ├── embedder.ts          # Embedding 生成、Mock Embedder 与缓存
│   │   ├── search.ts            # BM25、分数归一化与 MMR 去重
│   │   └── store/
│   │       ├── index.ts         # 存储导出
│   │       ├── vector-store.ts  # VectorStore 接口
│   │       ├── basic-vector-store.ts   # 内存向量存储
│   │       └── sqlite-vector-store.ts  # SQLite + sqlite-vec + FTS5 存储
│   ├── tools/                   # ToolRegistry、MCP 客户端与内置工具
│   ├── types/
│   └── utils/                   # token 估算与消息 / 工具结果字符串化
├── sample-data.txt              # 测试文件（用于工具演示）
├── pnpm-workspace.yaml          # pnpm 构建配置（允许 better-sqlite3 原生构建）
├── CHANGELOG.md
└── package.json
```

## 快速开始

### 1) 环境要求

- Node.js 22+
- pnpm 10+（`packageManager` 指定 `pnpm@10.12.1`）

### 2) 安装依赖

```bash
pnpm install
```

### 3) 配置环境变量（可选）

```bash
cp .env.example .env
```

| 变量                           | 作用                                                                                              |
| ------------------------------ | ------------------------------------------------------------------------------------------------- |
| `DEEPSEEK_API_KEY`             | 配置后使用 DeepSeek 模型（`deepseek-flash`）；不配置时回退到 `src/mock-model.ts`                  |
| `TAVILY_API_KEY`               | 启用 Tavily 搜索，`web_search` 会优先使用它                                                       |
| `SERPER_API_KEY`               | 没有配置 Tavily 时，作为 `web_search` 的后备搜索源                                                |
| `GITHUB_PERSONAL_ACCESS_TOKEN` | 配置后启动时连接 GitHub MCP Server，并注册 `mcp__github__*` 工具                                  |
| `DASHSCOPE_BASE_URL`           | DashScope Embedding API 地址，与 `DASHSCOPE_API_KEY` 同时配置后启用 `text-embedding-v3`（128 维） |
| `DASHSCOPE_API_KEY`            | DashScope API Key；未配置时使用本地 Mock Embedder                                                 |
| `RAG_STORE_MODE`               | 知识库存储模式：`default`（默认，内存）或 `sqlite`                                                |
| `RAG_STORE_PATH`               | `sqlite` 模式的知识库文件路径，默认 `.knowledge.db`                                               |
| `SUPABASE_URL`                 | Supabase 插件的项目地址；与 `SUPABASE_KEY` 任一缺失时插件使用 Mock 数据                           |
| `SUPABASE_KEY`                 | Supabase 插件的访问密钥                                                                           |

- 两个搜索 API Key 都没有配置时，`web_search` 会返回缺少 Key 的提示，其他本地工具仍可使用
- 没有配置 `GITHUB_PERSONAL_ACCESS_TOKEN`，或当前环境不允许拉起子进程时，CLI 会跳过 GitHub MCP，仅保留内置工具
- `DASHSCOPE_BASE_URL` 与 `DASHSCOPE_API_KEY` 需同时配置；二者缺一时 RAG 使用本地 Mock Embedder，检索仍可离线演示
- `RAG_STORE_MODE=sqlite` 时知识库持久化到 `RAG_STORE_PATH`（默认 `.knowledge.db`），该文件已在 `.gitignore` 中忽略

> 未配置 `GITHUB_PERSONAL_ACCESS_TOKEN` 时，启动日志会显示「使用 Mock MCP」；当前实现不会因此注册额外的 MCP 工具，`mcp__github__*` 不可用。

### 4) 启动

```bash
pnpm start
```

- 开发模式（监听变更）：

  ```bash
  pnpm dev
  ```

- 恢复上一次会话：

  ```bash
  pnpm continue
  ```

启动后可直接在 CLI 中输入自然语言指令，Agent 会自动决定是否调用工具。启动时会自动创建 `.memory/` 并加载已有记忆；会话消息保存在 `.sessions/default.jsonl`，模型用量记录追加写入 `.usage/today.jsonl`，记忆保存在 `.memory/MEMORY.md` 及同目录的 Markdown 文件，RAG 知识库在 `sqlite` 模式下写入 `.knowledge.db`（默认路径）。这些目录与数据库文件均已在 `.gitignore` 中忽略。

## 交互命令

| 命令                       | 说明                                                                           |
| -------------------------- | ------------------------------------------------------------------------------ |
| `/context`                 | 显示 16×16 的 Context 占用矩阵与分类图例                                       |
| `/usage`                   | 显示当前进程累计的 token 用量、cache 命中率、成本、无 cache 基准成本与节省金额 |
| `/cache off`               | 关闭 Mock cache 模拟，后续请求按 cache miss 计算                               |
| `/cache on`                | 重新开启 Mock cache 模拟                                                       |
| `/sim`                     | 注入 20 条模拟历史消息（5 轮，含大量工具结果），用于演示防线与压缩             |
| `/defend`                  | 立即执行 Context 防线，输出截断与修剪统计                                      |
| `/compact`                 | 立即执行 microcompact 与 LLM 摘要压缩                                          |
| `/memory`                  | 列出全部记忆条目（类型、名称与描述），并标出 lint 有警告的条目                 |
| `/memory search <关键词>`  | BM25 搜索记忆（名称 / 描述 / 内容，显示相关性分数，最多 5 条）                 |
| `/memory lint`             | 扫描记忆库，报告过期路径、久未读取与重名等问题                                 |
| `/dream`                   | 记忆整理：lint 扫描 → 清理 / 合并 / 更新 → 输出报告（使用当前模型）            |
| `/rag`                     | 查看知识库片段数与来源文档                                                     |
| `/rag ingest <路径>`       | 导入文档到知识库（分块 → Embedding → 写入当前存储）                            |
| `/skill`、`/skill list`    | 列出 `.skills/` 下可用的 skill 及激活状态                                      |
| `/skill load <name>`       | 激活指定 skill，其全文注入 System Prompt                                       |
| `/skill unload <name>`     | 卸载指定 skill                                                                 |
| `/<skill-name> [指令]`     | 激活 skill 并立即触发一轮执行，可附带额外指令                                  |
| `/plugin`、`/plugin list`  | 列出已加载插件（含其工具）与可加载插件                                         |
| `/plugin load <name>`      | 加载指定插件并注册其工具                                                       |
| `/plugin unload <name>`    | 卸载指定插件并移除其工具                                                       |
| `/status`                  | 输出当前消息数与 token 估算                                                    |
| `/exit`、`exit` 或直接回车 | 退出 CLI                                                                       |

启动时会自动执行一次 Context 防线与压缩检查（如果已有历史消息）；需要查看 Context 视图时输入 `/context`。

## 示例输入

### 配置模型后的自然语言示例

配置好 `DEEPSEEK_API_KEY` 后，可以直接用自然语言提问，例如：

- 查看 vercel/ai 的 issues（需要配置 GitHub MCP）
- 搜索一下 Vercel AI SDK 最新版本（需要 `TAVILY_API_KEY` 或 `SERPER_API_KEY`）
- 看一下 https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling 并总结重点
- 帮我看看 README.md
- 列出当前目录的文件
- 北京天气怎么样？
- 计算 `2 + 3 * 4`
- 用 `grep` 找出 sample-project 里的 TODO / FIXME
- 把本地 Markdown 文档导入知识库，再总结其中的要点
- 上次部署事故的复盘结论是什么？

### Mock 模型触发词

未配置 `DEEPSEEK_API_KEY` 时，输入以下触发词可以复现固定的工具调用与防护场景：

- `你好` / `hello` / `hi`：返回 mock 问候语
- `测试搜索`：调用 `grep` 搜索 `src` 中的 `export`
- `测试glob`：调用 `glob` 搜索 `**/*.ts`
- `测试编辑`：调用 `edit_file` 修改 `sample-data.txt`（注意会改动工作区文件）
- `测试bash`：调用 `bash` 执行示例命令
- `测试并发`：并行调用两个 `get_weather` 与一个 `list_directory`
- `测试重试`：前两次抛出 429 模拟错误，验证重试机制
- `测试死循环`：反复调用 `get_weather`，验证循环检测
- `测试截断`：读取 `sample-data.txt`，验证工具结果截断
- `记住 <内容>` / `remember <内容>`：调用 `memory` 保存记忆（含「喜欢 / 偏好」记为 `user`，含「不要 / 别 / don't」记为 `feedback`，其余记为 `project`）
- `我的记忆` / `记忆列表` / `memory list`：调用 `memory` 列出记忆
- `搜记忆 <关键词>` / `搜索记忆 <关键词>` / `找记忆 <关键词>` / `memory search <关键词>`：调用 `memory` 进行 BM25 搜索
- `lint 记忆` / `检查记忆` / `记忆体检` / `lint`：调用 `memory` 执行 lint 体检
- `dream`：触发多步记忆整理流程（list → lint → 删除过期 / 重名条目 → 报告）；使用 `/dream` 命令时也会走同一流程
- `导入文档 <路径.md>` / `ingest <路径.md>`：调用 `rag_ingest` 导入文档（未写路径时使用默认文档路径）
- 输入包含 `部署` / `deploy` / `事故` / `回滚` / `监控` / `迁移` / `知识库` / `搜索知识` / `查资料`：调用 `rag_search` 检索知识库
- `有哪些表` / `表列表` / `list table` / `数据库` / `database` / `supabase` / `sql`：调用 `supabase__list_tables`
- `查用户` / `用户数据` / `query user`：调用 `supabase__query` 查询 `users` 表
- `查帖子` / `文章列表` / `query post`：调用 `supabase__query` 查询 `posts` 表
- `插入` / `新增` / `insert`：调用 `supabase__insert` 向 `users` 表写入一条 Mock 记录
- `北京天气怎么样`：调用 `get_weather`
- `计算 2 + 3`：调用 `calculator`
- `帮我看看 README.md`：调用 `read_file`
- `列出当前目录的文件`：调用 `list_directory`
- `查看 vercel/ai 的 issues`：先通过 `tool_search` 查找 GitHub MCP 工具（需要配置 GitHub MCP）

Mock 模型只识别预设的触发词和少量简单模式；除这些场景外会返回默认提示。需要开放式对话时请配置 `DEEPSEEK_API_KEY`。

## 上下文管理与用量追踪

### Context 防线与压缩

- 每次调用模型前，会对消息列表执行 Context 防线：
  - Token 估算与追踪（`TokenTracker` / `estimateMessageTokens`）
  - 工具结果截断：单条超大结果保留头 60% / 尾 40%；整体超出预算时优先压缩最早的工具结果
  - TTL 清理：工具结果超过 5 分钟软修剪（保留头尾），超过 10 分钟硬清理；包含错误信息的工具结果不会被清理
- 估算用量达到上下文窗口 75%（约 150,000 tokens）时自动触发压缩：
  - microcompact：把较早的可清理工具结果替换为占位符，保留最近 3 条
  - LLM 摘要：保留最近 6 条消息，将其余历史压缩成结构化摘要，并与上次摘要合并
- 每次调用模型前执行防线；启动时及每轮对话结束后执行压缩检查。也可以使用 `/sim`、`/defend`、`/compact` 手动演示
- System Prompt 由 PromptBuilder 组装，依次包含核心规则、工具说明、延迟工具列表、记忆上下文、知识库上下文和会话上下文，并在每轮对话前基于当前会话状态重新生成

### 用量、cache 与成本

- 每个模型步骤的 usage 会归一化为 input / output / cache read / cache write，由 `UsageTracker` 估算成本后记录到 `.usage/today.jsonl`
- 价格表静态维护在 `src/usage/tracker.ts`（单位：$ / 1M tokens）；未列出的模型回退到 `mock-model` 的价格
- `/usage` 展示当前进程累计的 token、cache 命中率、成本、无 cache 基准成本与节省金额
- Mock 模型的 cache 模拟以 system prompt 的前缀指纹判断：前缀达到 512 tokens 时，首次请求记 `cacheWrite`，相同前缀的后续请求记 `cacheRead`；`/cache off` 会重置指纹并按 cache miss 计算
- `/context` 展示 16×16 的 Context 占用矩阵，图例包含 System prompt、System tools、Memory、Messages、Free space 与 Autocompact buffer；Memory 分类按注入 System Prompt 的记忆段落字符数估算

> 说明：当前窗口相关常量仍是代码内的固定值：Context 防线 / 压缩按 200,000 tokens 估算，`/context` 按 1,000,000 tokens 展示。Mock 模型只对 system prompt 前缀做 cache 模拟，默认 system prompt 约 45 tokens，低于 512 阈值，因此离线演示时 `/usage` 的命中率通常为 0；接入真实模型后，cache 数据来自服务商返回的 usage。

## 记忆系统

- 记忆保存在项目根目录的 `.memory/`：`MEMORY.md` 是索引文件，每条记忆保存为独立的 `{type}_{slug}.md` 文件，文件包含 YAML frontmatter（`name`、`description`、`type`、`lastWriteAt`、`lastReadAt`，后两者为 Unix 毫秒时间戳）与正文
- 支持四种记忆类型：`user`（用户偏好）、`feedback`（纠正反馈）、`project`（项目信息）、`reference`（参考资料）
- `memory` 工具提供六种操作：`save`（新增或覆盖同名记忆）、`list`（列表）、`search`（BM25 搜索）、`read`（读取指定文件并更新 `lastReadAt`）、`delete`（删除文件并清理索引）、`lint`（体检并返回内容预览与问题清单）；该工具标记为串行、读写，与其他写工具一样走 ToolRegistry 的独占锁
- `search` 使用 BM25 对名称 / 描述 / 内容进行分词和相关性排序（名称与描述加权，中文按字切分、英文按词切分），只返回得分大于 0 的前 5 条结果；`/memory search` 与 `memory` 工具的搜索结果都会显示 `score`
- `lint` 检查三类问题：`stale_path`（正文引用的文件路径已不存在）、`never_used`（超过该类型 TTL 未读取）与 `duplicate_name`（多条记忆重名）；TTL 分别为 `user` 365 天、`feedback` 90 天、`project` 30 天、`reference` 14 天
- `lint` 只做静态分析，不会修改文件；带 `lastReadAt` 的记忆才会参与过期检查。`/memory` 列表会用 ⚠️ 标出有问题的条目，`/memory lint` 打印详细报告；`memory` 工具的 `lint` 结果自带内容预览，Agent 可直接据此 `delete` 或 `save`
- 启动时 `MemoryStore` 会自动创建 `.memory/` 与 `MEMORY.md`，并打印已加载的记忆条数；记忆段落通过 PromptBuilder 的 `memoryContext` 注入 System Prompt，新会话无需 `--continue` 也能读取已有记忆
- System Prompt 中的记忆段落包含记忆条数、索引内容、`read` / `search` / `lint` 使用提示，以及记忆使用原则（先验证记忆是否仍然准确、不保存可从代码 / Git / 文档推导的信息等），并在每轮请求前重新生成
- 两个硬性约束：`MEMORY.md` 最多 200 行，超出时移除最早的条目；单个记忆文件读取最多 4000 字符，超出部分会被截断
- `/memory`（或 `memory`）查看全部记忆并标出问题条目，`/memory search <关键词>` 进行 BM25 搜索，`/memory lint` 执行体检；`/dream` 让 Agent 在当前会话中按「lint 扫描 → 清理 / 合并 / 更新 → 报告」流程整理记忆库；`/context` 的 Memory 分类会统计记忆段落的字符数

## RAG 知识库

- 文档导入：`rag_ingest` 工具（或 `/rag ingest <路径>` 命令）读取本地文档，按段落、Markdown 标题与句子递归切分为约 512 token（约 2048 字符）的片段，再用 Embedding 向量化后写入知识库
- Embedding：同时配置 `DASHSCOPE_BASE_URL` 与 `DASHSCOPE_API_KEY` 时调用 DashScope 的 `text-embedding-v3`（128 维）；否则回退到本地 Mock Embedder。相同文本的向量会在进程内缓存，避免重复计算 / 请求
- 存储模式：`RAG_STORE_MODE=default`（默认）使用内存存储，退出即清空；`sqlite` 模式使用 `chunks` + `chunks_vec`（sqlite-vec）+ `chunks_fts`（FTS5）三表结构，持久化到 `RAG_STORE_PATH`（默认 `.knowledge.db`）
- 混合检索：`rag_search` 同时运行向量相似度检索与关键词 BM25 / FTS5 检索，先将两路分数归一化，再按向量 0.7 / 关键词 0.3 加权合并；每路先取 `top_k × 4` 个候选，最后用 MMR（Jaccard 相似度）去重，返回 `top_k`（默认 5）个带来源、综合分与两路分数的片段
- 上下文注入：知识库非空时，System Prompt 会通过 `ragContext` Pipe 注入片段数量、来源文档与 `rag_search` 使用提示
- `/rag` 查看知识库片段数与来源；`/rag ingest <路径>` 异步导入文档并打印结果。可自行准备 Markdown 文档作为语料，导入后即可演练事故复盘、回滚流程等检索场景
- 提示：未配置 DashScope 时使用 Mock Embedder，离线演示的向量相关性主要来自字符分布；需要语义检索时请配置 DashScope

## Skills 技能系统

- skill 放在项目根目录的 `.skills/<skill-name>/SKILL.md`（该目录已在 `.gitignore` 中忽略），支持符号链接目录；目录名即 skill 名称
- `SKILL.md` 以 YAML front matter 开头：`description`（必填，字符串）、`when_to_use`（可选，字符串），其后为 skill 正文。缺少 `description` 或字段类型不合法的 skill 会被跳过并打印警告，不影响启动；`---js` 形式的 front matter 会被拒绝
- 渐进式加载：
  - Level 1：启动时只读取 front matter，未激活的 skill 仅以「名称 — 描述（适用场景）」列入 System Prompt
  - Level 2：`/skill load <name>` 或 `/<skill-name>` 激活后，正文才注入 System Prompt（超过 20,000 字符会截断），并附带 skill 目录路径
  - Level 3：skill 目录下的参考文件由 Agent 按需用 `read_file` 读取
- 注入 System Prompt 的名称、描述与适用场景会折叠换行并截断到 200 字符，避免 skill 元数据伪造 prompt 段落
- 与内置命令同名的 skill（如 `memory`）启动时会给出警告，`/<name>` 仍走内置命令，只能通过 `/skill load` 激活
- 激活状态仅保存在当前进程中，重启后需重新激活；`/context` 的 Skills 分类按注入的 skill 段落估算 token
- 示例：

  ```text
  .skills/
  └── code-review/
      ├── SKILL.md          # ---\ndescription: 审查代码变更\nwhen_to_use: 提交前自查\n---\n...
      └── checklist.md      # 参考文件
  ```

## Plugins 插件系统

- 插件实现 `PluginDefinition`（`name`、`version`、`description`、可选 `config`，以及 `activate(api)` / 可选 `destroy()`），在 `src/index.ts` 的 `availablePlugins` 中登记后即可通过 `/plugin load <name>` 加载
- 插件通过 `PluginApi` 与宿主交互：`registerTools()` 注册工具、`getConfig()` 读取配置、`log()` 输出日志；需要更多能力时扩展 `PluginApi` 即可。当前插件是在 `src/index.ts` 中静态登记的受信任进程内代码，`PluginApi` 只是约定入口而非安全沙箱；不支持加载不受信任的第三方代码
- 命名空间：插件工具注册时会加上 `<插件名>__` 前缀（如 `supabase__query`），描述前缀为 `[Plugin:<name>]`，避免与内置工具冲突
- 插件名与工具名仅支持小写字母、数字和单下划线，不能以数字或下划线开头或结尾，也不能连续使用下划线；与已有工具重名时插件加载会失败并回滚
- 配置中形如 `${ENV_VAR}` 的值会在加载时解析为对应环境变量，未设置时为空字符串
- 生命周期：CLI 启动时自动加载全部已登记插件（单个插件失败不影响其他）；`/plugin unload <name>` 会调用 `destroy()` 并移除其工具；正常退出、Ctrl+C / EOF、SIGINT / SIGTERM、未捕获异常及启动失败都会走同一个幂等清理路径
- 内置 Supabase 插件提供 `list_tables`、`query`（只读、可并发）与 `insert`（写入、串行）三个工具；未配置 `SUPABASE_URL` / `SUPABASE_KEY` 时返回 Mock 数据；当前真实模式尚未实现，配置两项后调用工具会明确报错，不会访问或修改远端数据库

## 内置工具一览

| 工具名           | 作用                                                          | 并发安全 | 只读 |
| ---------------- | ------------------------------------------------------------- | -------- | ---- |
| `web_search`     | 搜索互联网最新信息（Tavily / Serper）                         | 是       | 是   |
| `web_fetch`      | 抓取网页并转为 Markdown                                       | 是       | 是   |
| `get_weather`    | 查询城市天气（Mock 数据：北京 / 上海 / 深圳）                 | 是       | 是   |
| `calculator`     | 计算数学表达式                                                | 是       | 是   |
| `read_file`      | 读取文件内容                                                  | 是       | 是   |
| `list_directory` | 列目录内容                                                    | 是       | 是   |
| `glob`           | 按 glob 模式搜索文件                                          | 是       | 是   |
| `grep`           | 跨文件正则搜索                                                | 是       | 是   |
| `write_file`     | 写入文件                                                      | 否       | 否   |
| `edit_file`      | 精确替换文件片段                                              | 否       | 否   |
| `start_preview`  | 启动 `app/` 预览服务器                                        | 否       | 否   |
| `bash`           | 执行 Shell 命令                                               | 否       | 否   |
| `tool_search`    | 按工具名加载延迟工具的完整定义                                | 是       | 是   |
| `memory`         | 跨会话记忆管理（save / list / search / read / delete / lint） | 否       | 否   |
| `rag_ingest`     | 导入文档到知识库（分块 + Embedding）                          | 否       | 否   |
| `rag_search`     | 混合搜索知识库片段（向量 + 关键词）                           | 是       | 是   |

> 说明：MCP 工具（如 `mcp__github__*`）默认标记为延迟加载工具。CLI 启动时会区分活跃工具与延迟工具，并打印各自的 token 估算；System Prompt 会列出延迟工具名称与提示，并引导模型先调用 `tool_search` 获取完整参数 Schema。`tool_search` 支持逗号分隔多个精确工具名。

## GitHub MCP 工作流

- 配置 `GITHUB_PERSONAL_ACCESS_TOKEN` 后，CLI 启动时通过 `npx -y @modelcontextprotocol/server-github` 连接 GitHub MCP Server
- 远端工具以 `mcp__github__*` 注册并统一纳入 ToolRegistry；当前接入方式将它们视为只读、可并发，并标记为延迟工具按需加载
- System Prompt 引导 Agent 在查询 GitHub 仓库、Issue 等信息时，先通过 `tool_search` 获取工具定义，再调用对应 MCP 工具
- 退出 CLI 时会自动关闭 MCP 子进程，避免残留连接
- 未配置 Token、无法拉起子进程或连接失败时，会跳过 GitHub MCP，内置工具仍可正常使用

## 联网搜索说明

- `web_search` 优先走 Tavily；如果没有配置 Tavily，则自动回退到 Serper；两者都未配置时会返回缺少 Key 的提示
- 建议先让 Agent 用 `web_search` 找到候选来源，再按需用 `web_fetch` 抓取全文
- `web_fetch` 适合公开可访问的 HTTP(S) 页面，会把 HTML 内容转成更适合总结的 Markdown
- GitHub 相关问题优先走 `mcp__github__*`；通用公开网页检索再使用 `web_search` / `web_fetch`

## 本地预览说明

- `start_preview` 会为 `app/` 目录启动一个本地预览服务器，默认地址是 `http://localhost:8080`，可通过 `port` 参数指定端口
- 如果 `app/` 目录不存在，工具会返回错误；如果端口已被占用，会提示预览可能已经在运行
- 如果你要继续做前端 demo，可以直接复用现有 `app/index.html`

## 常用脚本

| 命令                 | 说明                                   |
| -------------------- | -------------------------------------- |
| `pnpm start`         | 启动 CLI Agent                         |
| `pnpm dev`           | 监听模式启动                           |
| `pnpm continue`      | 恢复上一次会话（`--continue`）         |
| `pnpm test`          | 运行 `src/**/*.test.ts`（node:test）   |
| `pnpm lint`          | 执行 ESLint 检查                       |
| `pnpm lint:fix`      | 自动修复可修复问题                     |
| `pnpm lint:cache`    | 使用缓存执行 ESLint                    |
| `pnpm format`        | 格式化 `src/` 下的源码                 |
| `pnpm format:check`  | 校验 `src/` 下的源码格式               |
| `pnpm preflight`     | 提交前检查（lint + format:check）      |
| `pnpm commit`        | 使用 Commitizen 交互式提交             |
| `pnpm release`       | 按 Conventional Commits 推导版本并发布 |
| `pnpm release:dry`   | Dry Run 预览发布流程                   |
| `pnpm release:first` | 首次发布（使用当前版本，不递增）       |

## 开发文档

README 仅保留项目使用与能力概览，开发流程拆分到独立文档：

- [提交规范](docs/development/commit-convention.md)
- [代码规范与质量检查](docs/development/code-style-and-quality.md)
- [发布流程](docs/development/release-process.md)

## 版本记录

- 详见 [CHANGELOG.md](CHANGELOG.md)

## License

ISC
