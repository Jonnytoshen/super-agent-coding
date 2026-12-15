import type { ModelMessage } from 'ai';
import { safeStringify } from './safe-stringify';
import { stringifyToolOutput } from './stringify-tool-output';

type MessagePart = Exclude<ModelMessage['content'], string>[number];

/**
 * 把 MessagePart 转成字符串，方便在日志里打印。
 */
export function stringifyMessagePart(part: MessagePart | string): string {
  if (typeof part === 'string') return part;

  switch (part.type) {
    case 'text':
      return part.text;
    case 'file':
      return `[file: ${part.mediaType}]`; // 不输出 base64，避免结果过大
    case 'tool-call':
      return `[tool-call] ${part.toolName}(${safeStringify(part.input)})`;
    case 'tool-result':
      return `[tool-result] ${part.toolName}: ${stringifyToolOutput(part.output)}`;
    default: {
      // reasoning、image（已弃用）、custom、tool-approval-* 等
      const p = part as { type: string; text?: unknown };
      if (p.type === 'reasoning' && typeof p.text === 'string') {
        return `[reasoning] ${p.text}`;
      }
      if (p.type === 'image') return '[image]';
      return '';
    }
  }
}

/**
 * 把 ModelMessage 转成字符串，方便在日志里打印。
 */
export function stringifyMessage(message: ModelMessage): string {
  const content = message.content as string | ReadonlyArray<MessagePart>;
  const body =
    typeof content === 'string'
      ? content
      : content.map(stringifyMessagePart).filter(Boolean).join('\n');

  return `${message.role}: ${body}`;
}

/**
 * 把多个 ModelMessage 转成字符串，方便在日志里打印。
 */
export function stringifyMessages(messages: ModelMessage[]): string {
  return messages.map(stringifyMessage).join('\n\n');
}
