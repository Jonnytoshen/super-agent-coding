/**
 * 安全的 JSON.stringify，避免循环引用等问题。
 */
export function safeStringify(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    return (
      JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? v.toString() : v) as string) ?? ''
    );
  } catch {
    return String(value); // 循环引用等
  }
}
