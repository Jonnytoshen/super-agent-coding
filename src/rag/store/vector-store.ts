import type { Chunk, StoredChunk } from '../chunker';

export interface VectorStore {
  add(chunk: Chunk, embedding: number[]): void;
  addBatch(items: Array<{ chunk: Chunk; embedding: number[] }>): void;
  /** 原子地用 items 替换某个来源下的全部 chunk，避免重新导入后残留旧片段。 */
  replaceSource(source: string, items: Array<{ chunk: Chunk; embedding: number[] }>): void;
  size(): number;
  clear(): void;
  sources(): string[];
  vectorSearch(
    queryEmbedding: number[],
    topK: number,
  ): Array<{ chunk: StoredChunk; score: number }>;
  /** score 为非负且越大越相关（BM25）；没有关键词命中的 chunk 不应返回。 */
  keywordSearch(query: string, topK: number): Array<{ chunk: StoredChunk; score: number }>;
}
