# Changelog

## [0.14.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.13.0...v0.14.0) (2026-12-21)

### Features

- **plugins:** add plugin system with manager and supabase plugin ([e076d35](https://github.com/Jonnytoshen/super-agent-coding/commit/e076d3524aede9b6762887fdaa0df2c153181d1e))

### Bug Fixes

- **cli:** clean up plugins on every exit path ([a3a9fb0](https://github.com/Jonnytoshen/super-agent-coding/commit/a3a9fb01eefa086f2bc6815c0d3a8f2d5c066e66))
- **mock:** only call tools provided to the model ([e868543](https://github.com/Jonnytoshen/super-agent-coding/commit/e86854354777d2b0920ace81a0fa96318cf20f6a))
- **plugins:** defer reprompt until plugin commands finish ([277e0da](https://github.com/Jonnytoshen/super-agent-coding/commit/277e0dab96115ff0e2c5addc38962456e387256b))
- **plugins:** reject tool ownership conflicts ([604527e](https://github.com/Jonnytoshen/super-agent-coding/commit/604527e353d5fa31235f4bb0cca4eb31ef6e625b))
- **plugins:** roll back failed activation ([f2b3eee](https://github.com/Jonnytoshen/super-agent-coding/commit/f2b3eee4a246bfd1db801b9caf64488cd4d922ea))
- **skills:** reserve the plugin command name ([92b2f12](https://github.com/Jonnytoshen/super-agent-coding/commit/92b2f12603abc71b53d816ccedf79627dc2dad97))
- **supabase:** unify mock mode and fail closed ([19fc023](https://github.com/Jonnytoshen/super-agent-coding/commit/19fc0231ea51de1d1f14a34d421b1c964c93ee41))
- **supabase:** validate mock queries and apply select ([0047e53](https://github.com/Jonnytoshen/super-agent-coding/commit/0047e53366e1eedf91fe143b9dec6a3690efc35a))

## [0.13.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.12.0...v0.13.0) (2026-12-21)

### Features

- **skills:** add skill loader, /skill commands and prompt injection ([ae3eb06](https://github.com/Jonnytoshen/super-agent-coding/commit/ae3eb0688927b5585f2db2326b0515b70f23e1ed))

### Bug Fixes

- **skills:** disable js front matter engine in gray-matter ([ad5e052](https://github.com/Jonnytoshen/super-agent-coding/commit/ad5e0525cc2c68f7d90b99f8682955ca8bbaa908))
- **skills:** do not let a skill shadow built-in commands in /<skill-name> ([09b8116](https://github.com/Jonnytoshen/super-agent-coding/commit/09b81166d210d69d0846ecc2e1a24df534c47f8a))
- **skills:** expose the skill directory so reference files can be read ([c47528f](https://github.com/Jonnytoshen/super-agent-coding/commit/c47528f133337fa94474ff03edc13cfe9a5ee6c6))
- **skills:** flatten and cap skill text injected into the prompt ([f2f0ba0](https://github.com/Jonnytoshen/super-agent-coding/commit/f2f0ba0ab987d98e96e6f0ab2843a2b62d7afe6a))
- **skills:** follow symlinked skill directories ([122d4e2](https://github.com/Jonnytoshen/super-agent-coding/commit/122d4e20d20d151bcb3f074089973e5cb97ac9de))
- **skills:** keep the full skill directory path in the prompt ([40e6418](https://github.com/Jonnytoshen/super-agent-coding/commit/40e6418a41474e88efe6c7ed0fae94aab45981d9))
- **skills:** persist completed messages when a skill run fails midway ([7a43f6c](https://github.com/Jonnytoshen/super-agent-coding/commit/7a43f6c6e3c1b460073e3608920eae0444607d44))
- **skills:** preserve whitespace in /<skill-name> arguments ([a374557](https://github.com/Jonnytoshen/super-agent-coding/commit/a374557e941069f1f39cb73403911b78e284f3f1))
- **skills:** re-prompt the REPL after a failed skill run ([3539db9](https://github.com/Jonnytoshen/super-agent-coding/commit/3539db92d1931ac0d552de3db1920f60d6f6dcf0))
- **skills:** report the injected skills section in /context ([3d7a5f6](https://github.com/Jonnytoshen/super-agent-coding/commit/3d7a5f67320dca38bf0c60d2174043210782eefb))
- **skills:** run /<skill-name> through the shared turn runner with context safeguards ([01c4061](https://github.com/Jonnytoshen/super-agent-coding/commit/01c40613753d472d47ce2388224cfc49ee4b382a))
- **skills:** show usage for /skill load and /skill unload without a name ([6f06441](https://github.com/Jonnytoshen/super-agent-coding/commit/6f06441ffe4bcd9e8ffe7a0d183ee5931ab76874))
- **skills:** skip a skill that fails to parse instead of crashing startup ([1cd1d18](https://github.com/Jonnytoshen/super-agent-coding/commit/1cd1d182d9f7d6841d3f4ee605a76dcf394b2365))
- **skills:** stop sending skill content twice on /<skill-name> ([c3d1688](https://github.com/Jonnytoshen/super-agent-coding/commit/c3d16889cf59538f11fc104b4e7322be8c8a6195))
- **skills:** validate front matter fields and skip invalid skills ([ba61bab](https://github.com/Jonnytoshen/super-agent-coding/commit/ba61bab3190074e974dc19da724b1292509df06a))
- **skills:** warn when a skill name shadows a built-in command ([bcd7e03](https://github.com/Jonnytoshen/super-agent-coding/commit/bcd7e03ffc009f254082e081471c18bab008bf49))

## [0.12.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.11.0...v0.12.0) (2026-12-18)

### Features

- **rag:** add RAG knowledge base with hybrid search ([446c67a](https://github.com/Jonnytoshen/super-agent-coding/commit/446c67a5972bece8602788d9f1a30eff46a19623))

### Bug Fixes

- **config:** ignore env placeholders and validate RAG_STORE_MODE ([244828c](https://github.com/Jonnytoshen/super-agent-coding/commit/244828ca1bee2cc36bd6c19452b6c8a9a53f09a4))
- **mock-model:** restore lint and dream responses ([8400534](https://github.com/Jonnytoshen/super-agent-coding/commit/8400534c8e1ed632f930d9e7a12a7480f48eb2ad))
- **rag:** allow re-importing documents in sqlite store ([a241727](https://github.com/Jonnytoshen/super-agent-coding/commit/a2417273032685f1fc3ed4d9450897bef2c9b95a))
- **rag:** allow re-importing documents in sqlite store ([5707647](https://github.com/Jonnytoshen/super-agent-coding/commit/5707647aa6c49826e5910c5bc64e1a85cc97eab9))
- **rag:** batch DashScope embedding requests and add timeout ([c35ff4c](https://github.com/Jonnytoshen/super-agent-coding/commit/c35ff4c4ca33c0fe0f56429f1f9029c0fbb12fe2))
- **rag:** bound the embedding cache and key it by model ([bc06f06](https://github.com/Jonnytoshen/super-agent-coding/commit/bc06f06c1ec7f58342278898c875f206c0abf05a))
- **rag:** cap the source list injected into the system prompt ([5e93e59](https://github.com/Jonnytoshen/super-agent-coding/commit/5e93e596c525fc7876b8fd9c687b28cf1e6a12cd))
- **rag:** clamp rag_search top_k to 1-20 ([8731c75](https://github.com/Jonnytoshen/super-agent-coding/commit/8731c752016b9a4f4285d9cab9a190146f1c248f))
- **rag:** handle /rag ingest errors and missing tool ([0c846fc](https://github.com/Jonnytoshen/super-agent-coding/commit/0c846fc5c2ebe751b7d679a0cf609e54e2d0d261))
- **rag:** keep chunk indices contiguous ([9d7df1d](https://github.com/Jonnytoshen/super-agent-coding/commit/9d7df1d4641454b609de01622957b82532d1c840))
- **rag:** keep chunk indices contiguous ([706cd85](https://github.com/Jonnytoshen/super-agent-coding/commit/706cd855174ef5e2684b46513d18847c94322e0f))
- **rag:** replace a source's chunks on re-import ([25cd0c1](https://github.com/Jonnytoshen/super-agent-coding/commit/25cd0c150d803458f03f8daa5c5ca3df6a454f98))
- **rag:** restore Chinese keyword matching and score calibration ([2a6098b](https://github.com/Jonnytoshen/super-agent-coding/commit/2a6098bf90f9b718766a86b2a4b40c4257babb17))
- **rag:** restore Chinese keyword matching and score calibration ([81830d6](https://github.com/Jonnytoshen/super-agent-coding/commit/81830d6bc9814f1d9e144f0df4dfdf62e8eff7dc))
- **rag:** share hybridSearch, precompute BM25 and fix min-max ties ([a1e9fa3](https://github.com/Jonnytoshen/super-agent-coding/commit/a1e9fa31df3dc20e8cd90e810014b11213e4e9f5))
- **rag:** use cosine vec table and track the embedding model ([0332cfc](https://github.com/Jonnytoshen/super-agent-coding/commit/0332cfc677ba37ce6e0886934e3e7a87373a2df4))

### Performance Improvements

- **rag:** prepare sqlite write statements once ([4ce655e](https://github.com/Jonnytoshen/super-agent-coding/commit/4ce655e1769324e59fe15ef67d597dde078984c6))
- **rag:** stop parsing unused embeddings in search results ([5b31fae](https://github.com/Jonnytoshen/super-agent-coding/commit/5b31faec06858428dba3c096e82d1a2b02c517b0))

### Reverts

- **rag:** revert follow-up RAG fixes ([42098d9](https://github.com/Jonnytoshen/super-agent-coding/commit/42098d9757e19d156c75afc209dd638ab7e302aa))

## [0.11.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.10.0...v0.11.0) (2026-12-16)

### Features

- **memory:** add /dream memory maintenance command ([84638ce](https://github.com/Jonnytoshen/super-agent-coding/commit/84638cead6b5a3aa3d8101be4dc21fe1e7a49912))
- **memory:** add BM25 search ([5358d7a](https://github.com/Jonnytoshen/super-agent-coding/commit/5358d7a423d3b1c9334ab942e0086dddf0a758fc))
- **memory:** add cross-session memory system ([e964688](https://github.com/Jonnytoshen/super-agent-coding/commit/e964688b05ef0f67613864918af7d6d545b4fc29))
- **memory:** add lint maintenance ([87bdc54](https://github.com/Jonnytoshen/super-agent-coding/commit/87bdc54c0504e33d1bc6cc5b9f99f00e4a0ec6a4))

## [0.10.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.9.0...v0.10.0) (2026-12-15)

### Features

- **usage:** add prompt cache simulation and cost tracking ([8eb55ec](https://github.com/Jonnytoshen/super-agent-coding/commit/8eb55ec692409231783032a6721ea6927c604fcf))

### Bug Fixes

- **commands:** sync token tracker after /defend ([03d8763](https://github.com/Jonnytoshen/super-agent-coding/commit/03d8763253e1eea702c01df882a501884ee18c29))
- **config:** finish switching model config to DeepSeek ([2c46302](https://github.com/Jonnytoshen/super-agent-coding/commit/2c46302a9537fb8de901514bca63584903957395))

## [0.9.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.8.0...v0.9.0) (2026-08-21)

### Features

- **cli:** wire context defense into agent loop with quick commands ([3769ae6](https://github.com/Jonnytoshen/super-agent-coding/commit/3769ae668e6ff571434891ba96318ac68787569d))
- **context:** add three-layer context defense module ([c33be4d](https://github.com/Jonnytoshen/super-agent-coding/commit/c33be4d8b7bf35fab931e0a7b3db81429fb69cec))

## [0.8.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.7.0...v0.8.0) (2026-08-19)

### Features

- **context:** add context compaction with microcompact and summarization ([d63a958](https://github.com/Jonnytoshen/super-agent-coding/commit/d63a95800289c60cecbb2e787aab418c2ca8929d))

### Bug Fixes

- **context:** preserve existing summary when compaction is skipped ([c5fbb04](https://github.com/Jonnytoshen/super-agent-coding/commit/c5fbb04c6245fe616f1cabd641382fc28c66ec9b))

## [0.7.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.6.0...v0.7.0) (2026-08-17)

### Features

- **prompt:** introduce PromptBuilder pipe for system prompt assembly ([9ef8149](https://github.com/Jonnytoshen/super-agent-coding/commit/9ef8149ecea24448eea88ea4a8d421557c567d78))
- **session:** add session persistence and --continue flag ([09c6154](https://github.com/Jonnytoshen/super-agent-coding/commit/09c615471bde21eea4b07fcf67216f5177e3875a))

## [0.6.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.5.0...v0.6.0) (2026-06-01)

### Features

- **cli:** wire dynamic tool discovery into startup prompt and tool dashboard ([dbd64e9](https://github.com/Jonnytoshen/super-agent-coding/commit/dbd64e9b538481fd3573083f6a94be5d65707d47))
- **tools:** add active and deferred tool summary APIs ([1318000](https://github.com/Jonnytoshen/super-agent-coding/commit/131800054df53431a6cdc2fbc8c283813bb5414d))
- **tools:** add deferred metadata fields to tool definition ([85003f0](https://github.com/Jonnytoshen/super-agent-coding/commit/85003f05289c887f3919bd1dbe3c7115fd35a12f))
- **tools:** add discovered tool tracking in registry ([194dbe2](https://github.com/Jonnytoshen/super-agent-coding/commit/194dbe2de000467c3a9febe107e05cf45a974609))
- **tools:** add exact-name lookup API for deferred tools ([4fcafad](https://github.com/Jonnytoshen/super-agent-coding/commit/4fcafad2d0f44e9f281cc86970249cfce3a00b02))
- **tools:** add token estimate stats for tool schemas ([44dc1cc](https://github.com/Jonnytoshen/super-agent-coding/commit/44dc1cc8ea8ad674bc01d62e0204c387a1496d09))
- **tools:** add tool_search for deferred tool schema loading ([a945b3e](https://github.com/Jonnytoshen/super-agent-coding/commit/a945b3e783edfdf52d70e35d6c8b042ca75deac3))
- **tools:** mark MCP tools as deferred with search hints ([cc085f3](https://github.com/Jonnytoshen/super-agent-coding/commit/cc085f35f6ff4f095cd9d00ae22bc591e76b1fdd))

## [0.5.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.4.3...v0.5.0) (2026-05-29)

### Features

- **cli:** connect GitHub MCP server and refresh CLI output ([0fd68a7](https://github.com/Jonnytoshen/super-agent-coding/commit/0fd68a7ae74463dee511fa41519ec2a96675dab0))
- **config:** expose GitHub MCP token from env ([609f4c4](https://github.com/Jonnytoshen/super-agent-coding/commit/609f4c47a9485c2e5bb7cf6001211d370272a969))
- **readme:** update documentation to highlight GitHub MCP integration and workflow ([2ff8246](https://github.com/Jonnytoshen/super-agent-coding/commit/2ff8246c0a85ca5425b4ce77fb7da3d639145391))
- **tools:** add MCP stdio client ([7286018](https://github.com/Jonnytoshen/super-agent-coding/commit/728601886024e090dfc251548c8c48b65a1e7c6d))
- **tools:** register tools from MCP servers ([9a1a14f](https://github.com/Jonnytoshen/super-agent-coding/commit/9a1a14f362d79e5ea315f269000aa1e52d140cfe))

## [0.4.3](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.4.2...v0.4.3) (2026-05-27)

### Features

- **agent:** rewrite system prompt for web-search mode ([66aba51](https://github.com/Jonnytoshen/super-agent-coding/commit/66aba51634cb07d48b436a03bed3ec91b4c57afd))
- **config:** export TAVILY_API_KEY and SERPER_API_KEY from env ([02b050c](https://github.com/Jonnytoshen/super-agent-coding/commit/02b050cb41fe5a3c1b78328027e6ac8485395402))
- **readme:** update README to highlight Research Agent workflow and new tools ([e73d90c](https://github.com/Jonnytoshen/super-agent-coding/commit/e73d90c64fcfd5c6b843e18991a967d957c337c8))
- **tools:** add web_fetch markdown fetcher ([4059610](https://github.com/Jonnytoshen/super-agent-coding/commit/4059610be844d951c472f5996684d00b718a11ea))
- **tools:** add WebSearch tool with Tavily and Serper fallback ([04e2a42](https://github.com/Jonnytoshen/super-agent-coding/commit/04e2a429cadd002ddf94d9d7171ec4c4862d41f6))
- **tools:** migrate to factory-based tools ([0ec1d4e](https://github.com/Jonnytoshen/super-agent-coding/commit/0ec1d4e616b5ea03a45cceff34cc6eeeb47962f8))

### Bug Fixes

- **mock-model:** rename fetch_url → web_fetch and bump to v0.4.3 ([83e70a2](https://github.com/Jonnytoshen/super-agent-coding/commit/83e70a28d6dae8f3184b69f078e33dc52f6d0a58))

## [0.4.2](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.4.1...v0.4.2) (2026-05-26)

### Features

- **cli:** 更新 Mini Apps 引导提示与启动示例 ([3e8984a](https://github.com/Jonnytoshen/super-agent-coding/commit/3e8984ad078f5a03df37d2d682e381b2af26885e))
- **code-analysis:** 新增代码分析示例项目 ([6f4e547](https://github.com/Jonnytoshen/super-agent-coding/commit/6f4e54720a3561e3b42461ac129c025f815b9e53))
- **mock-model:** 新增代码分析、文档研究和 Vibe Coding cases ([d19fe18](https://github.com/Jonnytoshen/super-agent-coding/commit/d19fe18d8f64c7584d02b2d17ea06727afa75a5d))
- **tools:** 新增 fetch_url 网页抓取工具 ([4558b0e](https://github.com/Jonnytoshen/super-agent-coding/commit/4558b0ef0e29694e0c4c33dbe90e0dc77a5a0d7a))
- **tools:** 新增 start_preview 预览服务器工具 ([8aee7d1](https://github.com/Jonnytoshen/super-agent-coding/commit/8aee7d140d47a6ae45a3a63d723e66da6ca37224))
- **tools:** 注册 fetch_url 和 start_preview 工具 ([1abada4](https://github.com/Jonnytoshen/super-agent-coding/commit/1abada4693e0e0e5ddf743d26a177e955125d356))
- **vibe-coding:** 新增 Vibe Coding 预置脚手架 ([46dac69](https://github.com/Jonnytoshen/super-agent-coding/commit/46dac69e3f6142372ea2e3aacd26256ada62be28))

## [0.4.1](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.4.0...v0.4.1) (2026-05-25)

### Features

- add sample data file for test tools ([ad18fbb](https://github.com/Jonnytoshen/super-agent-coding/commit/ad18fbbe32c888ff9d05660e451f1338f16bdce7))
- **dependencies:** add fast-glob package for enhanced file operations ([69b40e1](https://github.com/Jonnytoshen/super-agent-coding/commit/69b40e151129ff996b2ef7da69320b7f8deb9fdf))
- **tools:** 新增 BashTool，支持执行 shell 命令 ([bd63b75](https://github.com/Jonnytoshen/super-agent-coding/commit/bd63b75f8240f5cac8f2dad1f9cd1537b3e77f28))
- **tools:** 新增 EditFileTool，支持文件精确局部替换 ([10be348](https://github.com/Jonnytoshen/super-agent-coding/commit/10be348e26e549aac9166fb6749104bdfbe7d85b))
- **tools:** 新增 GlobTool，支持 glob 模式文件搜索 ([fd6f9af](https://github.com/Jonnytoshen/super-agent-coding/commit/fd6f9af8c5e473f4ab97848056ed665cf21fcb69))
- **tools:** 新增 GrepTool，支持跨文件正则搜索 ([907bc43](https://github.com/Jonnytoshen/super-agent-coding/commit/907bc43484233f031b094ddae0f1f7954f8871f5))

## [0.4.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.3.0...v0.4.0) (2026-05-22)

### Features

- **mock-model:** 支持并发工具调用、文件工具意图检测、简化 usage 常量 ([e54d0fb](https://github.com/Jonnytoshen/super-agent-coding/commit/e54d0fbffa49628d6405d1d55f65affa463ec9cb))
- **tool-registry:** implement ToolRegistry and truncateResult function for tool management ([04d9a37](https://github.com/Jonnytoshen/super-agent-coding/commit/04d9a37b740923fa278127c779c84be984d7d397))
- **tool-registry:** 为 ToolRegistry 引入读写锁，保障工具并发安全 ([8256d39](https://github.com/Jonnytoshen/super-agent-coding/commit/8256d39251707c86c3022fe371aa997eaf189f33))
- **tools:** 新增文件操作工具及 ToolDefinition 统一定义 ([d4e5561](https://github.com/Jonnytoshen/super-agent-coding/commit/d4e55619c0ed0119aac12e47990c7e912e564553))

## [0.3.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.2.0...v0.3.0) (2026-05-21)

### Features

- add @ai-sdk/provider dependency ([c9c63c2](https://github.com/Jonnytoshen/super-agent-coding/commit/c9c63c21c65fed48f96d75690117de6f9b140ad8))
- add mock model implementation with tool calling and loop testing support ([b0e0d39](https://github.com/Jonnytoshen/super-agent-coding/commit/b0e0d3916b4ffce292b14b457bbd45fb175c2c16))
- add three-layer agent loop protection ([861f9d2](https://github.com/Jonnytoshen/super-agent-coding/commit/861f9d282d4be28eef426e71109d294d93c42868))
- **types:** add SafeAny type and index export ([233cada](https://github.com/Jonnytoshen/super-agent-coding/commit/233cada41c358b6a1dea94fafeb8f6896f77af76))

## [0.2.0](https://github.com/Jonnytoshen/super-agent-coding/compare/v0.1.0...v0.2.0) (2026-05-19)

### Features

- **agent:** implement multi-step agent loop ([e7aea8d](https://github.com/Jonnytoshen/super-agent-coding/commit/e7aea8d0b2ac04959ad0aec819cdc947fb721d75))
- **tools:** add WeatherTool and CalculatorTool ([cf4efa0](https://github.com/Jonnytoshen/super-agent-coding/commit/cf4efa033a8cd9d2137d25afd0e797cd5510e73a))
- wire agent loop and tools into CLI entry ([df61fed](https://github.com/Jonnytoshen/super-agent-coding/commit/df61fed3a06cb16aab2dcd12276b36475d2919a3))

### Bug Fixes

- **tsconfig:** enable skipLibCheck to allow JSON module import ([fc29796](https://github.com/Jonnytoshen/super-agent-coding/commit/fc29796f2ae4b7155891eb8ff9b49e2bcacd1711))

## 0.1.0 (2026-05-19)

### Features

- add interactive CLI chat agent with Qwen model ([b07249f](https://github.com/Jonnytoshen/super-agent-coding/commit/b07249fe3c6440a3f8b62354e6db17916b20af7a))

### Bug Fixes

- **release:** delegate auto-bump to conventional-changelog plugin ([5e50c39](https://github.com/Jonnytoshen/super-agent-coding/commit/5e50c39aea3802571daa6d8e66fc08b4095ee040))
- **release:** use --no-increment for first release and guard same-version bump ([277ebe5](https://github.com/Jonnytoshen/super-agent-coding/commit/277ebe52bf406f116538ce271edfce2ba05284b7))
