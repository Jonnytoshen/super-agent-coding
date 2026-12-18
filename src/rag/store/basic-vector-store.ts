import type { Chunk, StoredChunk } from '../chunker';
import type { VectorStore } from './vector-store';
import {
  bm25Score,
  calcCandidateCount,
  KEYWORD_WEIGHT,
  mmrSelect,
  normalizeMinMax,
  normalizeViaSigmoid,
  type SearchResult,
  tokenize,
  VECTOR_WEIGHT,
} from '../search';
import { cosineSimilarity, embed, type EmbeddingFn } from '../embedder';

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
    const queryTerms = tokenize(query);
    const docCount = this.size();
    return this.chunks
      .map((chunk) => ({ chunk, score: bm25Score(queryTerms, chunk.text, docCount, this.chunks) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  async hybridSearch(
    embedFn: EmbeddingFn,
    query: string,
    topK: number = 5,
  ): Promise<SearchResult[]> {
    const candidateCount = calcCandidateCount(topK, this.size());
    if (candidateCount === 0) return [];

    // Path 1: Vector search
    const [queryVec] = await embed(embedFn, [query]);
    const vectorResults = this.vectorSearch(queryVec, candidateCount);

    // Path 2: Keyword search (BM25-like TF-IDF scoring)
    const keywordResults = this.keywordSearch(query, candidateCount);

    // Normalize scores to [0, 1]
    const vecNorm = normalizeMinMax(vectorResults.map((r) => r.score));
    const kwNorm = normalizeViaSigmoid(keywordResults.map((r) => r.score));

    // Merge into unified candidate set
    const candidates = new Map<string, SearchResult>();

    for (let i = 0; i < vectorResults.length; i++) {
      const id = vectorResults[i].chunk.id;
      candidates.set(id, {
        chunk: vectorResults[i].chunk,
        score: vecNorm[i] * VECTOR_WEIGHT,
        vectorScore: vecNorm[i],
        keywordScore: 0,
      });
    }

    for (let i = 0; i < keywordResults.length; i++) {
      const id = keywordResults[i].chunk.id;
      const existing = candidates.get(id);
      if (existing) {
        existing.keywordScore = kwNorm[i];
        existing.score += kwNorm[i] * KEYWORD_WEIGHT;
      } else {
        candidates.set(id, {
          chunk: keywordResults[i].chunk,
          score: kwNorm[i] * KEYWORD_WEIGHT,
          vectorScore: 0,
          keywordScore: kwNorm[i],
        });
      }
    }

    // Sort by combined score
    const sorted = [...candidates.values()].sort((a, b) => b.score - a.score);

    // MMR deduplication
    return mmrSelect(sorted, topK);
  }
}
