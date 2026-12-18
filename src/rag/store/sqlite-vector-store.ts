/**
 * 生产级 RAG：SQLite 三表架构
 *
 * 生产环境推荐 SQLite + sqlite-vec + FTS5 三表架构：
 *
 * - **chunks**：表是数据源头，存原文、向量 JSON、来源、模型名、时间戳。备份、调试、导出都查这张表。
 * - **chunks_vec**：是 sqlite-vec 提供的虚拟表，把向量存成二进制并做索引加速，专门服务向量相似度搜索。可以把它理解成 chunks 表 embedding 列的专用搜索索引。
 * - **chunks_fts**：是 FTS5 虚拟表，建倒排索引 + BM25 排序，专门服务关键词搜索。同样是 chunks 表 text 列的专用搜索索引。
 */
import Database from 'better-sqlite3';
import * as sqliteVec from 'sqlite-vec';
import type { VectorStore } from './vector-store';
import type { Chunk, StoredChunk } from '../chunker';
import {
  calcCandidateCount,
  mmrSelect,
  normalizeMinMax,
  tokenize,
  type SearchResult,
} from '../search';
import { embed, type EmbeddingFn } from '../embedder';

type ChunkEntity = {
  id: string;
  text: string;
  source: string;
  chunk_index: number;
  embedding: string;
  model: string;
  updated_at: number;
};

type VecChunkEntity = {
  id: string;
  embedding: Float32Array;
  distance: number;
};

type FTS5ChunkEntity = {
  id: string;
  text: string;
  source: string;
  rank: number;
};

// chunks_fts 的 text 列存的是 tokenize() 后的文本而非原文；旧库需要按版本重建一次索引。
const FTS_INDEX_VERSION = 1;

export class SqliteVectorStore implements VectorStore {
  private db: Database.Database;
  private stmts: {
    deleteChunk: Database.Statement;
    deleteVec: Database.Statement;
    deleteFts: Database.Statement;
    insertChunk: Database.Statement;
    insertVec: Database.Statement;
    insertFts: Database.Statement;
  };

  constructor(dbPath: string = '.knowledge.db') {
    this.db = new Database(dbPath);
    sqliteVec.load(this.db); // 加载向量搜索扩展
    this.createTables();
    this.migrateFtsIndex();
    this.stmts = this.prepareWriteStatements();
  }

  // 写入语句只依赖表结构，预编译一次即可在批量导入时复用。
  private prepareWriteStatements() {
    const { db } = this;
    return {
      deleteChunk: db.prepare('DELETE FROM chunks WHERE id = ?'),
      deleteVec: db.prepare('DELETE FROM chunks_vec WHERE id = ?'),
      deleteFts: db.prepare('DELETE FROM chunks_fts WHERE id = ?'),
      insertChunk: db.prepare(
        `INSERT INTO chunks (id, text, source, chunk_index, embedding, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ),
      insertVec: db.prepare('INSERT INTO chunks_vec (id, embedding) VALUES (?, ?)'),
      insertFts: db.prepare('INSERT INTO chunks_fts (id, text, source) VALUES (?, ?, ?)'),
    };
  }

  private createTables() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chunks (
        id TEXT PRIMARY KEY,
        text TEXT NOT NULL,
        source TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        embedding TEXT NOT NULL,
        model TEXT NOT NULL DEFAULT 'text-embedding-v3',
        updated_at INTEGER NOT NULL
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS chunks_vec USING vec0(
        id TEXT PRIMARY KEY,
        embedding FLOAT[128]
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
        text, id UNINDEXED, source UNINDEXED
      );
    `);
  }

  /**
   * 旧版 chunks_fts 直接索引了原文：FTS5 的 unicode61 tokenizer 会把一整句没有空格的
   * 中文当作一个 token，自然语言查询因此返回 0 条。升级后必须用 tokenize() 后的文本
   * 重建一次 FTS 索引；用 SQLite 的 user_version 记录格式版本，避免每次启动都全量重建。
   */
  private migrateFtsIndex(): void {
    const version = this.db.pragma('user_version', { simple: true }) as number;
    if (version >= FTS_INDEX_VERSION) return;

    const rows = this.db.prepare('SELECT id, text, source FROM chunks').all() as Array<
      Pick<ChunkEntity, 'id' | 'text' | 'source'>
    >;

    const rebuild = this.db.transaction(() => {
      this.db.exec('DELETE FROM chunks_fts');
      const insert = this.db.prepare('INSERT INTO chunks_fts (id, text, source) VALUES (?, ?, ?)');
      for (const row of rows) {
        insert.run(row.id, tokenize(row.text).join(' '), row.source);
      }
      this.db.pragma(`user_version = ${FTS_INDEX_VERSION}`);
    });
    rebuild();
  }

  add(chunk: Chunk, embedding: number[]): void {
    // vec0 虚拟表不支持 INSERT OR REPLACE 的主键冲突处理，重复导入会抛 UNIQUE constraint failed；
    // 因此「先删旧行再插新行」放进同一个事务（嵌套在 addBatch 中时 better-sqlite3 自动降级为 savepoint）。
    this.db.transaction(() => {
      this.deleteChunk(chunk.id);
      this.insertChunk(chunk, embedding);
    })();
  }

  private deleteChunk(id: string): void {
    // 三张表必须一起清理：少删任何一张都会留下孤儿索引，或在重新插入时再次触发主键冲突。
    this.stmts.deleteChunk.run(id);
    this.stmts.deleteVec.run(id);
    this.stmts.deleteFts.run(id);
  }

  private insertChunk(chunk: Chunk, embedding: number[]): void {
    const now = Date.now();
    this.stmts.insertChunk.run(
      chunk.id,
      chunk.text,
      chunk.source,
      chunk.index,
      JSON.stringify(embedding),
      now,
    );
    this.stmts.insertVec.run(chunk.id, Buffer.from(new Float32Array(embedding).buffer));

    // FTS5 unicode61 会把一整段连续中文当作一个 token，所以 chunks_fts 里存的是
    // tokenize() 后、以空格分隔的词，和 keywordSearch 的查询分词保持同一口径。
    // 原文仍然保存在 chunks 表中，展示和向量化都继续使用原文。
    this.stmts.insertFts.run(chunk.id, tokenize(chunk.text).join(' '), chunk.source);
  }

  addBatch(items: Array<{ chunk: Chunk; embedding: number[] }>): void {
    const tx = this.db.transaction(() => {
      for (const { chunk, embedding } of items) this.add(chunk, embedding);
    });
    tx(); // 事务批量写入，比逐条快很多
  }

  size(): number {
    return (this.db.prepare('SELECT COUNT(*) as n FROM chunks').get() as { n: number }).n;
  }

  clear(): void {
    this.db.exec('DELETE FROM chunks; DELETE FROM chunks_vec; DELETE FROM chunks_fts;');
  }

  sources(): string[] {
    return (
      this.db.prepare('SELECT DISTINCT source FROM chunks').all() as { source: string }[]
    ).map((r) => r.source);
  }

  vectorSearch(
    queryEmbedding: number[],
    topK: number,
  ): Array<{ chunk: StoredChunk; score: number }> {
    const buf = Buffer.from(new Float32Array(queryEmbedding).buffer);
    // JOIN 查询中 sqlite-vec 收不到外层的 LIMIT，必须用 k = ? 限制 KNN 候选数。
    const rows = this.db
      .prepare(
        `
      SELECT v.id, v.distance, c.text, c.source, c.chunk_index, c.embedding
      FROM chunks_vec v
      JOIN chunks c ON c.id = v.id
      WHERE v.embedding MATCH ?
        AND k = ?
      ORDER BY v.distance
    `,
      )
      .all(buf, topK) as Omit<
      ChunkEntity & Omit<VecChunkEntity, 'embedding'>,
      'model' | 'updated_at'
    >[];

    return rows.map((r) => ({
      chunk: {
        id: r.id,
        text: r.text,
        source: r.source,
        index: r.chunk_index,
        tokenEstimate: Math.ceil(r.text.length / 4),
        embedding: JSON.parse(r.embedding),
        addedAt: 0,
      },
      score: 1 - r.distance, // cosine distance → similarity
    }));
  }

  keywordSearch(query: string, topK: number): Array<{ chunk: StoredChunk; score: number }> {
    // 用户输入是自然语言，不是 FTS5 查询语法；逐词引用，避免 ?、引号或 OR 等被解析为操作符。
    const terms = [...new Set(tokenize(query))];
    if (terms.length === 0) return [];
    const ftsQuery = terms.map((term) => `"${term.replaceAll('"', '""')}"`).join(' OR ');

    const rows = this.db
      .prepare(
        `
      SELECT f.id, bm25(chunks_fts) AS rank, c.text, c.source, c.chunk_index, c.embedding
      FROM chunks_fts f
      JOIN chunks c ON c.id = f.id
      WHERE chunks_fts MATCH ?
      ORDER BY rank
      LIMIT ?
        `,
      )
      .all(ftsQuery, topK) as Omit<ChunkEntity & FTS5ChunkEntity, 'model' | 'updated_at'>[];

    return rows.map((r) => ({
      chunk: {
        id: r.id,
        text: r.text,
        source: r.source,
        index: r.chunk_index,
        tokenEstimate: Math.ceil(r.text.length / 4),
        embedding: JSON.parse(r.embedding),
        addedAt: 0,
      },
      score: r.rank < 0 ? -r.rank / (1 - r.rank) : 1 / (1 + r.rank),
    }));
  }

  // 混合搜索：直接在 SQLite 层完成向量 + 关键词双路检索
  async hybridSearch(
    embedFn: EmbeddingFn,
    query: string,
    topK: number = 5,
  ): Promise<SearchResult[]> {
    const candidateCount = calcCandidateCount(topK, this.size());
    if (candidateCount === 0) return [];

    const [queryVec] = await embed(embedFn, [query]);

    // 路径 1: sqlite-vec 向量搜索
    const vectorResults = this.vectorSearch(queryVec, candidateCount);

    // 路径 2: FTS5 关键词搜索
    const keywordResults = this.keywordSearch(query, candidateCount);

    // 归一化 + 加权合并
    const vecScores = normalizeMinMax(vectorResults.map((r) => r.score));
    const kwScores = normalizeMinMax(keywordResults.map((r) => r.score));

    const candidates = new Map<string, SearchResult>();
    for (let i = 0; i < vectorResults.length; i++) {
      const id = vectorResults[i].chunk.id;
      candidates.set(id, {
        chunk: vectorResults[i].chunk,
        score: vecScores[i] * 0.7,
        vectorScore: vecScores[i],
        keywordScore: 0,
      });
    }
    for (let i = 0; i < keywordResults.length; i++) {
      const id = keywordResults[i].chunk.id;
      const existing = candidates.get(id);
      if (existing) {
        existing.keywordScore = kwScores[i];
        existing.score += kwScores[i] * 0.3;
      } else {
        candidates.set(id, {
          chunk: keywordResults[i].chunk,
          score: kwScores[i] * 0.3,
          vectorScore: 0,
          keywordScore: kwScores[i],
        });
      }
    }

    const sorted = [...candidates.values()].sort((a, b) => b.score - a.score);

    // MMR deduplication
    return mmrSelect(sorted, topK);
  }
}
