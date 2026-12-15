import type { ModelMessage, ToolResultPart } from 'ai';
import { approxTokensFromChars } from './chars-tokens';

const TOOL_CALL_OVERHEAD_CHARS = 80;
const TOOL_RESULT_OVERHEAD_CHARS = 80;
const FILE_PART_CHARS = 1000; // 文件/图片的粗略占位值，按需调整

type ToolResultOutput = ToolResultPart['output'];
type ToolContentPart = Extract<ToolResultOutput, { type: 'content' }>['value'][number];

/**
 * 估算任意值占用的字符数。粗略按 JSON 字符串长度算。
 * 对于 null / undefined，返回 0。
 */
function charsOf(value: unknown): number {
  if (value == null) return 0;
  if (typeof value === 'string') return value.length;
  try {
    return JSON.stringify(value)?.length ?? 0;
  } catch {
    return 0; // BigInt、循环引用等
  }
}

/**
 * 估算 ToolContentPart 占用的字符数。粗略按 JSON 字符串长度 + 固定开销算。
 * 对于 file 类型，按 FILE_PART_CHARS 计算。
 */
function toolContentPartChars(part: ToolContentPart): number {
  switch (part.type) {
    case 'text':
      return part.text.length;
    case 'file':
      return part.data.type === 'text' ? part.data.text.length : FILE_PART_CHARS;
    default:
      return charsOf(part); // custom 等
  }
}

/**
 * 估算 ToolResultOutput 占用的字符数。粗略按 JSON 字符串长度 + 固定开销算。
 * 对于 content 类型，按各个 part 的字符数累加。
 */
function toolOutputChars(output: ToolResultOutput): number {
  switch (output.type) {
    case 'text':
    case 'error-text':
      return output.value.length;
    case 'json':
    case 'error-json':
      return charsOf(output.value);
    case 'execution-denied':
      return (output.reason ?? '').length;
    case 'content':
      return output.value.reduce((n, p) => n + toolContentPartChars(p), 0);
    default:
      return 0;
  }
}

/**
 * 估算消息列表占用的 token 数。粗略按字符数除以 CHARS_PER_TOKEN。
 * 对于 tool-call / tool-result，按 JSON 字符串长度 + 80 个固定开销算。
 */
export function approxMessageTokens(messages: ModelMessage[]): number {
  let chars = 0;

  for (const m of messages) {
    if (m.role === 'system') continue;

    const parts = typeof m.content === 'string' ? [m.content] : m.content;

    for (const part of parts) {
      // 处理字符串类型的 content，直接按长度计数
      if (typeof part === 'string') {
        chars += part.length;
        continue;
      }

      switch (part.type) {
        case 'text':
        case 'reasoning':
          chars += part.text.length;
          break;
        case 'tool-call':
          chars += charsOf(part.input) + TOOL_CALL_OVERHEAD_CHARS;
          break;
        case 'tool-result':
          chars += toolOutputChars(part.output) + TOOL_RESULT_OVERHEAD_CHARS;
          break;
        // 其他类型（file、tool-approval-response 等）不计入
      }
    }
  }

  return approxTokensFromChars(chars);
}
