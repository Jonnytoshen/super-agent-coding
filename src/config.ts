import 'dotenv/config';

// DEEPSEEK API KEY
export const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || '';

// TAVILY API KEY
export const TAVILY_API_KEY = process.env.TAVILY_API_KEY;

// SERPER API KEY
export const SERPER_API_KEY = process.env.SERPER_API_KEY;

// GitHub Personal Access Token
export const GITHUB_PERSONAL_ACCESS_TOKEN = process.env.GITHUB_PERSONAL_ACCESS_TOKEN;

// .env.example 里的 your_*_here 占位符视为未配置，否则直接复制模板会让占位符被当成真实值。
function envValue(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value && !/^your_.+_here$/.test(value) ? value : undefined;
}

const RAG_STORE_MODES = ['default', 'sqlite'] as const;

function ragStoreMode(): (typeof RAG_STORE_MODES)[number] {
  const mode = envValue('RAG_STORE_MODE') ?? 'default';
  if (!(RAG_STORE_MODES as readonly string[]).includes(mode)) {
    throw new Error(`RAG_STORE_MODE 只能是 ${RAG_STORE_MODES.join(' 或 ')}，当前为 "${mode}"`);
  }
  return mode as (typeof RAG_STORE_MODES)[number];
}

export const config = {
  dashscope: {
    baseURL: envValue('DASHSCOPE_BASE_URL') ?? '',
    apiKey: envValue('DASHSCOPE_API_KEY') ?? '',
  },
  ragStoreMode: ragStoreMode(),
  ragStorePath: envValue('RAG_STORE_PATH') ?? '.knowledge.db',
};
