import 'dotenv/config';

// DEEPSEEK API KEY
export const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || '';

// TAVILY API KEY
export const TAVILY_API_KEY = process.env.TAVILY_API_KEY;

// SERPER API KEY
export const SERPER_API_KEY = process.env.SERPER_API_KEY;

// GitHub Personal Access Token
export const GITHUB_PERSONAL_ACCESS_TOKEN = process.env.GITHUB_PERSONAL_ACCESS_TOKEN;

export const config = {
  dashscope: {
    baseURL: process.env.DASHSCOPE_BASE_URL || '',
    apiKey: process.env.DASHSCOPE_API_KEY || '',
  },
  ragStoreMode: process.env.RAG_STORE_MODE || 'default',
  ragStorePath: process.env.RAG_STORE_PATH || '.knowledge.db',
};
