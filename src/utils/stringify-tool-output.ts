import type { ModelMessage } from 'ai';
import { safeStringify } from './safe-stringify';

// 从 prompt 类型里推导，避免依赖具体的导出名
type ToolMessage = Extract<ModelMessage, { role: 'tool' }>;
type ToolResultPart = Extract<ToolMessage['content'][number], { type: 'tool-result' }>;
type ToolOutput = ToolResultPart['output'];
type ContentPart = Extract<ToolOutput, { type: 'content' }>['value'][number];

/**
 * 把 ContentPart 转成字符串，方便在日志里打印。
 * 对于 file / image 等非文本类型，返回 `[file: mediaType]`。
 */
export function stringifyToolContentPart(part: ContentPart): string {
  switch (part.type) {
    case 'text':
      return part.text;
    case 'file':
      // v7 统一后的文件形态（图片也是 file，mediaType 为 image/*）
      return `[file: ${part.mediaType ?? 'unknown'}]`;
    default:
      return '';
  }
}

/**
 * 把 ToolOutput 转成字符串，方便在日志里打印。
 * 对于 content 类型，按顺序把各个 part 拼接成一行文本。
 */
export function stringifyToolOutput(output: ToolOutput): string {
  switch (output.type) {
    case 'text':
      return output.value;
    case 'error-text':
      return `[error] ${output.value}`;
    case 'json':
      return safeStringify(output.value);
    case 'error-json':
      return `[error] ${safeStringify(output.value)}`;
    case 'execution-denied':
      return output.reason ?? 'Tool call execution denied.';
    case 'content':
      return output.value.map(stringifyToolContentPart).filter(Boolean).join('\n');
    default:
      return '';
  }
}

/**
 * 从 prompt 里提取所有 tool-result 的内容，按时间正序拼接成一段文本。
 * 方便在日志里打印。
 */
// export function getToolResultContent(prompt: LanguageModelV4Prompt): string {
//   const perMessage: string[][] = [];

//   for (let i = prompt.length - 1; i >= 0; i--) {
//     const msg = prompt[i];
//     if (msg.role === 'user') break;
//     if (msg.role !== 'tool') continue;

//     // unshift 保证最终按时间正序
//     perMessage.unshift(
//       msg.content
//         .filter((p): p is ToolResultPart => p.type === 'tool-result')
//         .map((p) => stringifyToolOutput(p.output)),
//     );
//   }

//   return perMessage.flat().join('\n');
// }
