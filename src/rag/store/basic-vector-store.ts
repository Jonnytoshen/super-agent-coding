import type { Chunk, StoredChunk } from '../chunker';
import type { VectorStore } from './vector-store';
import { bm25Scores, tokenize } from '../search';
import { cosineSimilarity } from '../embedder';

export class BasicVectorStore implements VectorStore {
  private chunks: StoredChunk[] = [];

  add(chunk: Chunk, embedding: number[]): void {
    const existing = this.chunks.findIndex((c) => c.id === chunk.id);
    if (existing >= 0) {
      this.chunks[existing] = { ...chunk, embedding, addedAt: Date.now() };
    } else {
      this.chunks.push({ ...chunk, embedding, addedAt: Date.now() });
    }
  }

  addBatch(items: Array<{ chunk: Chunk; embedding: number[] }>): void {
    for (const { chunk, embedding } of items) {
      this.add(chunk, embedding);
    }
  }

  replaceSource(source: string, items: Array<{ chunk: Chunk; embedding: number[] }>): void {
    this.chunks = this.chunks.filter((c) => c.source !== source);
    this.addBatch(items);
  }

  size(): number {
    return this.chunks.length;
  }

  clear(): void {
    this.chunks = [];
  }

  sources(): string[] {
    return [...new Set(this.chunks.map((c) => c.source))];
  }

  vectorSearch(
    queryEmbedding: number[],
    topK: number,
  ): Array<{ chunk: StoredChunk; score: number }> {
    return this.chunks
      .map((chunk) => ({ chunk, score: cosineSimilarity(queryEmbedding, chunk.embedding) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  keywordSearch(query: string, topK: number): Array<{ chunk: StoredChunk; score: number }> {
    const scores = bm25Scores(tokenize(query), this.chunks);
    return this.chunks
      .map((chunk, i) => ({ chunk, score: scores[i] }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}
