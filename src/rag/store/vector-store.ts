import type { Chunk } from '../chunker';

export interface VectorStore {
  add(chunk: Chunk, embedding: number[]): void;
  addBatch(items: Array<{ chunk: Chunk; embedding: number[] }>): void;
  /** 原子地用 items 替换某个来源下的全部 chunk，避免重新导入后残留旧片段。 */
  replaceSource(source: string, items: Array<{ chunk: Chunk; embedding: number[] }>): void;
  size(): number;
  clear(): void;
  /** 释放底层资源（如数据库连接）；纯内存实现可以不实现。 */
  close?(): void;
  sources(): string[];
  vectorSearch(queryEmbedding: number[], topK: number): Array<{ chunk: Chunk; score: number }>;
  /** score 为非负且越大越相关（BM25）；没有关键词命中的 chunk 不应返回。 */
  keywordSearch(query: string, topK: number): Array<{ chunk: Chunk; score: number }>;
}
