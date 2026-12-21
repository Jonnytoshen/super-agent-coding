export interface ShutdownTask {
  name: string;
  run: () => void | Promise<void>;
}

/**
 * 将多个清理任务合并成一个幂等的关闭函数。
 * 任一任务失败时记录错误并继续执行剩余任务。
 */
export function createShutdown(tasks: readonly ShutdownTask[]): () => Promise<void> {
  let pending: Promise<void> | undefined;

  return () => {
    if (!pending) {
      pending = Promise.resolve().then(async () => {
        for (const task of tasks) {
          try {
            await task.run();
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            console.error(`[shutdown] ${task.name} 清理失败: ${msg}`);
          }
        }
      });
    }
    return pending;
  };
}
