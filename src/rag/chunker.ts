/**
 * Chunker - 文档分块
 *
 * 分块策略直接影响检索质量——[PremAI 2026 基准测试](https://blog.premai.io/chunking-benchmarks-2026/)显示，
 * 递归分块（按段落边界切分）的准确率是 69%，而语义分块（用 embedding 相似度判断主题边界）反而只有 54%。
 * 原因是语义分块的误差会累积——一个切分点判断错了，后面的都跟着错。
 *
 * **递归段落分块**：
 *
 * - 优先按段落切分，遇到 Markdown 标题（# 或 ##）时，如果当前已有内容，则作为自然的切分边界开启新 chunk。
 * - 如果单个段落就超过目标大小，则按句子切分。
 * - 目标是每个 chunk 大约 512 token。
 */
export interface Chunk {
  id: string;
  text: string;
  source: string;
  index: number;
  tokenEstimate: number;
}

export interface StoredChunk extends Chunk {
  embedding: number[];
  addedAt: number;
}

const TARGET_TOKENS = 512;
const CHARS_PER_TOKEN = 4;
const TARGET_CHARS = TARGET_TOKENS * CHARS_PER_TOKEN;

export function chunkDocument(source: string, text: string): Chunk[] {
  const paragraphs = text.split(/\n{2,}/);
  const chunks: Chunk[] = [];
  let current = '';
  let idx = 0;

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    // 当遇到 Markdown 标题（# 或 ##）且当前已有内容时，作为自然的切分边界开启新 chunk
    const isHeading = /^#{1,3}\s/.test(trimmed);

    if (
      (isHeading && current.length > 50) ||
      (current.length + trimmed.length + 2 > TARGET_CHARS && current.length > 0)
    ) {
      chunks.push(makeChunk(source, current.trim(), idx++));
      current = '';
    }

    // 单个段落就超过目标大小，按句子切分
    if (trimmed.length > TARGET_CHARS) {
      if (current.length > 0) {
        chunks.push(makeChunk(source, current.trim(), idx++));
        current = '';
      }

      const sentences = trimmed.split(/(?<=[。！？.!?])\s*/);
      let sentBuf = '';
      for (const sent of sentences) {
        if (sentBuf.length + sent.length + 1 > TARGET_CHARS && sentBuf.length > 0) {
          chunks.push(makeChunk(source, sentBuf.trim(), idx++));
          sentBuf = '';
        }
        sentBuf += (sentBuf ? ' ' : '') + sent;
      }
      if (sentBuf.trim()) {
        current = sentBuf.trim();
      }
    } else {
      current += (current ? '\n\n' : '') + trimmed;
    }
  }

  if (current.trim()) {
    // 前面每个 chunk 都是用 idx++ 分配连续编号，最后一块也必须用当前的 idx——
    // 用 idx + 1 会让最后一个 chunk 的 index（以及基于它的 id）跳号。
    chunks.push(makeChunk(source, current.trim(), idx));
  }

  return chunks;
}

function makeChunk(source: string, text: string, index: number): Chunk {
  return {
    id: `${source}#${index}`,
    text,
    source,
    index,
    tokenEstimate: estimateTokens(text),
  };
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}
