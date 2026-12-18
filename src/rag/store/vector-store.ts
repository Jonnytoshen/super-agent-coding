import type { Chunk, StoredChunk } from '../chunker';
import type { EmbeddingFn } from '../embedder';
import type { SearchResult } from '../search';

export interface VectorStore {
  add(chunk: Chunk, embedding: number[]): void;
  addBatch(items: Array<{ chunk: Chunk; embedding: number[] }>): void;
  size(): number;
  clear(): void;
  sources(): string[];
  vectorSearch(
    queryEmbedding: number[],
    topK: number,
  ): Array<{ chunk: StoredChunk; score: number }>;
  keywordSearch(query: string, topK: number): Array<{ chunk: Chunk; score: number }>;
  hybridSearch(embedFn: EmbeddingFn, query: string, topK: number): Promise<SearchResult[]>;
}
