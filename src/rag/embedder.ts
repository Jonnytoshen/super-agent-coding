/**
 * Embedding——把文本变成向量
 *
 * Embedding 是 RAG 管线里最"神奇"的一步：一段中文文本进去，一串浮点数出来。这串数字编码了文本的语义
 * 信息——意思相近的文本，向量之间的夹角（cosine similarity）更小。
 *
 * 推荐的 embedding 模型：
 *
 * - OpenAI `text-embedding-3-small`（快速上手）
 * - Gemini Embedding 2（全能型，文本、图片、音频、视频都支持）
 * - Voyage-3-large（代码场景适用）
 * - DashScope `text-embedding-v3`（中文表现优秀）
 */
const DIMS = 128;
export const DASHSCOPE_EMBEDDING_MODEL = 'text-embedding-v3';
export const MOCK_EMBEDDING_MODEL = 'mock';
// DashScope text-embedding-v3 单次请求最多 10 条输入
const EMBEDDING_BATCH_SIZE = 10;
const EMBEDDING_TIMEOUT_MS = 30_000;

export type EmbeddingFn = ((texts: string[]) => Promise<number[][]>) & { model?: string };

export function createMockEmbedder(): EmbeddingFn {
  return Object.assign((texts: string[]) => Promise.resolve(texts.map(mockEmbed)), {
    model: MOCK_EMBEDDING_MODEL,
  });
}

function mockEmbed(text: string): number[] {
  const vec: number[] = new Array(DIMS).fill(0);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    vec[i % DIMS] += code;
    vec[(i * 7 + 13) % DIMS] += code * 0.3;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

/**
 * 创建 DashScope 的 Embedding 函数
 *
 * @param baseURL DashScope API 基础 URL
 * @param apiKey DashScope API Key
 * @returns Embedding 函数
 */
export function createDashScopeEmbedder(baseURL: string, apiKey: string): EmbeddingFn {
  const embedBatch = async (texts: string[]): Promise<number[][]> => {
    const resp = await fetch(baseURL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: DASHSCOPE_EMBEDDING_MODEL,
        input: texts,
        dimensions: DIMS,
      }),
      signal: AbortSignal.timeout(EMBEDDING_TIMEOUT_MS),
    });
    if (!resp.ok) {
      throw new Error(`Embedding API error: ${resp.status} ${await resp.text()}`);
    }
    const data = (await resp.json()) as { data: Array<{ index: number; embedding: number[] }> };
    return [...data.data].sort((a, b) => a.index - b.index).map((d) => d.embedding);
  };

  return Object.assign(
    async (texts: string[]) => {
      const vectors: number[][] = [];
      for (let i = 0; i < texts.length; i += EMBEDDING_BATCH_SIZE) {
        vectors.push(...(await embedBatch(texts.slice(i, i + EMBEDDING_BATCH_SIZE))));
      }
      return vectors;
    },
    { model: DASHSCOPE_EMBEDDING_MODEL },
  );
}

/**
 * **Embedding** 缓存是一个容易忽略但很重要的优化。同一段文本 + 同一个模型，生成的向量是确定性的，
 * 重复调 API 纯属浪费钱。
 * 先查缓存，只对没见过的文本调 API。导入一个大文档时，如果有几个 chunk 内容相同（比如重复出现的免责声明），
 * 缓存能省掉重复的 API 调用。
 */
const embedCache = new Map<string, number[]>();
const EMBED_CACHE_MAX_ENTRIES = 2000;

function cacheKey(fn: EmbeddingFn, text: string): string {
  return `${fn.model ?? ''}\0${text}`;
}

function cacheGet(key: string): number[] | undefined {
  const hit = embedCache.get(key);
  if (hit) {
    embedCache.delete(key); // 重新插入以标记为最近使用
    embedCache.set(key, hit);
  }
  return hit;
}

function cacheSet(key: string, vector: number[]): void {
  embedCache.set(key, vector);
  if (embedCache.size > EMBED_CACHE_MAX_ENTRIES) {
    embedCache.delete(embedCache.keys().next().value as string); // 淘汰最久未用的条目
  }
}

/**
 * 包装 Embedding 函数，先查缓存再调用实际的 Embedding API
 * @param fn 实际的 Embedding 函数
 * @param texts 待生成向量的文本数组
 * @returns 文本对应的向量数组
 */
export async function embed(fn: EmbeddingFn, texts: string[]): Promise<number[][]> {
  const results: number[][] = new Array(texts.length);
  const uncached: { idx: number; text: string }[] = [];

  for (let i = 0; i < texts.length; i++) {
    const cached = cacheGet(cacheKey(fn, texts[i]));
    if (cached) {
      results[i] = cached;
    } else {
      uncached.push({ idx: i, text: texts[i] });
    }
  }

  if (uncached.length > 0) {
    const vectors = await fn(uncached.map((u) => u.text));
    for (let i = 0; i < uncached.length; i++) {
      results[uncached[i].idx] = vectors[i];
      cacheSet(cacheKey(fn, uncached[i].text), vectors[i]);
    }
  }

  return results;
}

/**
 * 计算两个向量的余弦相似度
 * **Cosine Similarity**(余弦相似度) 是比较两个向量"有多像"的标准方法——两个向量方向越接近，值越接近 1, 越不相似则越接近 -1。
 * @param a 第一个向量
 * @param b 第二个向量
 * @returns 两个向量的余弦相似度
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0,
    normA = 0,
    normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

export { DIMS };
