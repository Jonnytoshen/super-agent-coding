const CHARS_PER_TOKEN = 3.5;

/**
 * 粗略估算字符数占用的 token 数。按 CHARS_PER_TOKEN 计算。
 */
export function approxTokensFromChars(chars: number): number {
  return Math.ceil(chars / CHARS_PER_TOKEN);
}
