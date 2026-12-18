/**
 * 混合检索——两条路径合并排序
 *
 * **混合检索的核心思路：跑两条搜索路径，各取所长，合并排序。**
 *
 * 路径一：向量搜索，擅长语义匹配，聚焦语义相关的召回链路（70%权重）
 * 路径二：关键词搜索，擅长精确匹配，聚焦精确匹配的片段召回（30%权重）
 *
 * 最终将两条路径的结果进行归一化加权合并，并通过 MMR 去重，得到最终排序结果。
 *
 * **`CANDIDATE_MULTIPLIER = 4` 是一个重要的参数:**
 * 如果最终要返回 5 条结果，先从两条路径各取 20 条候选。原因是向量搜索的 top-5 和关键词搜索的 top-5
 * 可能是完全不同的文档集。如果各取 5 条就合并，好结果可能在某一条路径里排第 6 被截断了。
 *
 */
import type { StoredChunk } from './chunker';

export interface SearchResult {
  chunk: StoredChunk;
  score: number;
  vectorScore: number;
  keywordScore: number;
}

export const VECTOR_WEIGHT = 0.7;
export const KEYWORD_WEIGHT = 0.3;
export const CANDIDATE_MULTIPLIER = 4;
export const MMR_LAMBDA = 0.7;

export function calcCandidateCount(topK: number, total: number): number {
  return Math.min(topK * CANDIDATE_MULTIPLIER, total);
}

/**
 * **分词**
 *
 * 英文 / 数字按词切分，中文按单字切分，并统一转为小写。
 *
 * SQLite FTS5 的 unicode61 tokenizer 只按空白与标点切词——一整句没有空格的中文
 * 会被当作一个 token，自然语言提问（例如「上次部署出了什么事故」）永远命中不了。
 * 因此这里采用和 `memory/search.ts` 一致的轻量方案：中文逐字成为 token，SQLite 侧
 * 建索引时也使用本函数的输出，保证索引与查询使用同一套 token 口径。
 * 不引入额外分词依赖的代价是单字召回较杂，交给 BM25 / FTS5 的排序来收敛。
 *
 * @param text 文本
 * @returns 词数组
 */
export function tokenize(text: string): string[] {
  const tokens = text.toLowerCase().match(/[a-z0-9_]+|[\u4e00-\u9fff]/g) ?? [];
  // 单个英文字母 / 数字没有检索价值，直接丢掉；中文单字则本身就是有意义的最小单位。
  return tokens.filter((token) => token.length > 1 || /[\u4e00-\u9fff]/.test(token));
}

/**
 * **BM25 评分**
 *
 * 计算文档相对于查询的 BM25 分数。
 *
 * @param queryTerms 查询词数组
 * @param docText 文档文本
 * @param N 文档总数
 * @param allDocs 所有文档
 * @returns BM25 分数
 */
export function bm25Score(
  queryTerms: string[],
  docText: string,
  N: number,
  allDocs: StoredChunk[],
): number {
  const k1 = 1.2;
  const b = 0.75;
  const docTokens = tokenize(docText);
  const avgDl = allDocs.reduce((s, d) => s + tokenize(d.text).length, 0) / (N || 1);
  const dl = docTokens.length;
  let score = 0;

  for (const term of queryTerms) {
    const tf = docTokens.filter((t) => t === term).length;
    const df = allDocs.filter((d) => tokenize(d.text).includes(term)).length;
    const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
    const tfNorm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (dl / avgDl)));
    score += idf * tfNorm;
  }

  return score;
}

/**
 * **归一化：两种分数不能直接相加**
 *
 * cosine similarity 的理论范围是 [-1, 1]；BM25 分数的尺度则取决于查询和文档集合。
 * 因此，合并前需要对两路分数分别做变换，再按权重加和。
 *
 * 当前实现对向量候选分数使用 min-max 归一化，对 BM25 分数使用从 0 起算的 sigmoid：
 * 标准 sigmoid 在 0 处等于 0.5，而 BM25 的 0 分表示「完全没有关键词命中」——直接映射
 * 会把所有没命中的 chunk 抬成半命中。因此改用 2 * sigmoid(x) - 1 把 0 锚回 0，
 * 同时保留单调性和 (0, 1) 的值域。min-max 保留候选集内的相对线性差异，但会受极端值
 * 影响；sigmoid 会压缩较大的分数，因此 BM25 分数很大时，候选之间的差异可能变小。
 */

/**
 * **最小-最大归一化**
 *
 * 将分数线性映射到 [0, 1]。
 *
 * @param scores 分数数组
 * @returns 归一化后的分数数组
 */
export function normalizeMinMax(scores: number[]): number[] {
  if (scores.length === 0) return [];
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const range = max - min || 1;
  return scores.map((s) => (s - min) / range);
}

/**
 * **Sigmoid 归一化（0 分不抬分）**
 *
 * 标准 sigmoid 的 sigmoid(0) = 0.5，而 BM25 的 0 分表示「没有关键词命中」。
 * 直接映射会让所有未命中的候选白拿 0.5 的关键词分；这里用 2 * sigmoid(s) - 1
 * 把 0 锚到 0、把正分映射到 (0, 1)，且保持单调，不改变候选之间的相对顺序。
 *
 * @param scores 分数数组
 * @returns 归一化后的分数数组
 */
export function normalizeViaSigmoid(scores: number[]): number[] {
  return scores.map((s) => Math.max(0, 2 / (1 + Math.exp(-s)) - 1));
}

/**
 * **MMR 去重：避免返回高度相似的结果**
 *
 * MMR（Maximal Marginal Relevance）通过在选择候选时同时考虑相关性和多样性，避免返回高度相似的文档。
 * 在实现中，`MMR_LAMBDA` 控制相关性和多样性的权重，通常取 0.7，即 70% 相关性，30% 多样性。
 *
 * 选择候选时，首先选取得分最高的文档，然后在剩余候选中计算每个文档的 MMR 值，选择 MMR 值最大的文档
 * 加入已选集合，直到达到 topK。
 *
 * 公式为：`MMR = λ * relevance - (1 - λ) * maxSim`，其中 `relevance` 是候选的原始得分，`maxSim` 是
 * 候选与已选文档的最大相似度，`λ` 控制两者的权重。
 *
 * 多样性度量用的是 **Jaccard similarity**（两个文本的词集交集/并集），而不是再算一次 embedding cosine
 * ——零额外 API 成本。
 *
 */
export function mmrSelect(results: SearchResult[], topK: number): SearchResult[] {
  if (results.length <= topK) return results;

  const selected: SearchResult[] = [results[0]];
  const remaining = results.slice(1);

  while (selected.length < topK && remaining.length > 0) {
    let bestIdx = 0;
    let bestMmr = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const relevance = remaining[i].score;
      const maxSim = Math.max(
        ...selected.map((s) => jaccardSimilarity(s.chunk.text, remaining[i].chunk.text)),
      );
      const mmr = MMR_LAMBDA * relevance - (1 - MMR_LAMBDA) * maxSim;
      if (mmr > bestMmr) {
        bestMmr = mmr;
        bestIdx = i;
      }
    }

    selected.push(remaining[bestIdx]);
    remaining.splice(bestIdx, 1);
  }

  return selected;
}

/**
 * **Jaccard 相似度**
 *
 * 计算两个文本的 Jaccard 相似度，即词集交集与并集的比值。
 *
 * @param a 第一个文本
 * @param b 第二个文本
 * @returns Jaccard 相似度，范围 [0, 1]
 */
function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));
  const intersection = [...setA].filter((t) => setB.has(t)).length;
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}
