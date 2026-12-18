import fs from 'node:fs';
import type { VectorStore } from '../rag/store';
import type { EmbeddingFn } from '../rag/embedder';
import type { ToolDefinition } from './tool-registry';
import { embed } from '../rag/embedder';
import { chunkDocument } from '../rag/chunker';
import { hybridSearch } from '../rag/search';

const DEFAULT_TOP_K = 5;
const MAX_TOP_K = 20;

// top_k 由模型传入，需要限制为合理的正整数，否则负数、小数或超大值会导致异常检索。
function clampTopK(top_k?: number): number {
  const k = Math.trunc(Number(top_k));
  if (!Number.isFinite(k) || k < 1) return DEFAULT_TOP_K;
  return Math.min(k, MAX_TOP_K);
}

export type RagIngestToolParams = {
  path: string;
};

export type RagSearchToolParams = {
  query: string;
  top_k?: number;
};

/**
 * 将文档导入 RAG 知识库。
 * @param vectorStore 知识库向量存储实例
 * @param embedFn 文本向量化函数
 * @param path 文档路径
 * @returns 导入结果字符串
 */
export async function ingestRagDocument(
  vectorStore: VectorStore,
  embedFn: EmbeddingFn,
  path: string,
): Promise<string> {
  try {
    const text = fs.readFileSync(path, 'utf-8');
    const chunks = chunkDocument(path, text);
    const embeddings = await embed(
      embedFn,
      chunks.map((c) => c.text),
    );
    vectorStore.replaceSource(
      path,
      chunks.map((c, i) => ({ chunk: c, embedding: embeddings[i] })),
    );
    return `已导入 ${chunks.length} 个文档片段（来源: ${path}）。知识库共 ${vectorStore.size()} 个片段。`;
  } catch (e: unknown) {
    return `导入失败: ${(e as Error).message}`;
  }
}

/**
 * 在 RAG 知识库中搜索相关文档片段。
 * @param vectorStore 知识库向量存储实例
 * @param embedFn 文本向量化函数
 * @param query 搜索查询
 * @param top_k 返回结果数量（默认 5）
 * @returns 搜索结果字符串
 */
export async function searchRagDocument(
  vectorStore: VectorStore,
  embedFn: EmbeddingFn,
  query: string,
  top_k?: number,
): Promise<string> {
  if (vectorStore.size() === 0) return '知识库为空，请先使用 rag_ingest 导入文档。';
  const results = await hybridSearch(vectorStore, embedFn, query, clampTopK(top_k));
  if (results.length === 0) return `没有找到与 "${query}" 相关的内容。`;
  return results
    .map(
      (r, i) =>
        `[${i + 1}] 来源: ${r.chunk.source} | 综合分: ${r.score.toFixed(3)} (向量: ${r.vectorScore.toFixed(2)}, 关键词: ${r.keywordScore.toFixed(2)})\n${r.chunk.text}`,
    )
    .join('\n\n---\n\n');
}

/**
 * 创建 RAG 工具集合，包括文档导入和知识库搜索工具。
 *
 * `rag_search` 的结果格式刻意展示了每条结果的来源和综合分——Agent 能看到信息从哪来，帮它判断可信度。
 * 结合分块阶段按标题与段落控制的 Chunk 粒度，既保证了完整语义不被中间硬截断，又精准控制了上下文预算。
 *
 * @param vectorStore 知识库向量存储实例
 * @param embedFn 文本向量化函数
 * @returns RAG 工具集合：
 *          - rag_ingest: 导入文档到知识库
 *          - rag_search: 从知识库中搜索相关信息
 */
export function createRagTools(vectorStore: VectorStore, embedFn: EmbeddingFn): ToolDefinition[] {
  const ragIngestTool: ToolDefinition<RagIngestToolParams, string> = {
    name: 'rag_ingest',
    description: '将文档导入知识库。path 为文件路径，内容会被分块、向量化后存储。',
    parameters: {
      type: 'object',
      properties: { path: { type: 'string', description: '文档路径' } },
      required: ['path'],
      additionalProperties: false,
    },
    isConcurrencySafe: false,
    isReadOnly: false,
    execute: async ({ path }) => {
      return await ingestRagDocument(vectorStore, embedFn, path);
    },
  };

  const ragSearchTool: ToolDefinition<RagSearchToolParams, string> = {
    name: 'rag_search',
    description: '从知识库中搜索相关信息。返回最相关的文档片段。',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '搜索查询' },
        top_k: { type: 'number', description: '返回结果数量（默认 5）' },
      },
      required: ['query'],
      additionalProperties: false,
    },
    isConcurrencySafe: true,
    isReadOnly: true,
    execute: async ({ query, top_k }) => {
      return await searchRagDocument(vectorStore, embedFn, query, top_k);
    },
  };

  return [ragIngestTool, ragSearchTool];
}
