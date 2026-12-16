/**
 * 记忆工具（Memory Tool）
 * 这个工具允许模型在不同会话之间保存和检索信息。
 *
 * 功能：
 * - 保存记忆：模型可以调用此工具保存信息，指定名称、类型和内容。
 * - 列出记忆：模型可以查看当前存储的所有记忆条目。
 * - 搜索记忆：模型可以根据关键词搜索记忆条目。
 * - 读取记忆：模型可以读取指定文件名的记忆内容。
 * - 删除记忆：模型可以删除指定文件名的记忆条目。
 */

import type { MemoryStore } from '../memory/store';
import type { ToolDefinition } from './tool-registry';

type SaveAction = {
  action: 'save';
  name: string;
  description?: string;
  type: 'user' | 'feedback' | 'project' | 'reference';
  content: string;
};

function executeSaveAction(memoryStore: MemoryStore, args: SaveAction): string {
  if (!args.name || !args.type || !args.content) {
    return '保存失败：需要 name、type、content 参数';
  }
  const filename = memoryStore.save({
    name: args.name,
    description: args.description || args.name,
    type: args.type,
    content: args.content,
  });
  return `已保存到记忆: ${filename}`;
}

type ListAction = {
  action: 'list';
};

function executeListAction(memoryStore: MemoryStore): string {
  const entries = memoryStore.list();
  if (entries.length === 0) return '没有记忆条目。';
  return (
    `记忆列表（${entries.length} 条）：\n` +
    entries.map((e) => `  [${e.type}] ${e.name} — ${e.description}`).join('\n')
  );
}

type SearchAction = {
  action: 'search';
  query: string;
};

function executeSearchAction(memoryStore: MemoryStore, args: SearchAction): string {
  const results = memoryStore.search(args.query || '', 5);
  if (results.length === 0) return `没有找到与 "${args.query}" 相关的记忆。`;
  return (
    `BM25 搜索结果（${results.length} 条）：\n` +
    results
      .map(
        (h) =>
          `  [score=${h.score.toFixed(2)}] [${h.entry.type}] ${h.entry.name} — ${h.entry.description}`,
      )
      .join('\n')
  );
}

type ReadAction = {
  action: 'read';
  filename: string;
};

function executeReadAction(memoryStore: MemoryStore, args: ReadAction): string {
  if (!args.filename) return '读取失败：需要 filename 参数';
  return memoryStore.loadFile(args.filename) ?? `文件不存在: ${args.filename}`;
}

type DeleteAction = {
  action: 'delete';
  filename: string;
};

function executeDeleteAction(memoryStore: MemoryStore, args: DeleteAction): string {
  if (!args.filename) return '删除失败：需要 filename 参数';
  return memoryStore.delete(args.filename)
    ? `已删除: ${args.filename}`
    : `文件不存在: ${args.filename}`;
}

type LintAction = {
  action: 'lint';
};

function executeLintAction(memoryStore: MemoryStore): string {
  const reports = memoryStore.lint();
  if (reports.length === 0) return '记忆库健康，没有发现问题。';
  const lines = [`记忆库 lint 报告（${reports.length} 条有问题）：`, ''];
  for (const r of reports) {
    const fname = r.entry.filePath.split('/').pop();
    const preview = r.entry.content.slice(0, 100).replace(/\n/g, ' ');
    lines.push(`📁 ${fname}  [${r.entry.type}] ${r.entry.name}`);
    lines.push(`   内容预览: ${preview}${r.entry.content.length > 100 ? '...' : ''}`);
    for (const issue of r.issues) lines.push(`   • ${issue.kind}: ${issue.message}`);
    lines.push('');
  }
  lines.push('提示: 基于以上报告直接操作即可（delete 删除、save 覆盖更新），不需要逐条 read。');
  return lines.join('\n');
}

export function createMemoryTool(memoryStore: MemoryStore): ToolDefinition {
  return {
    name: 'memory',
    description:
      '管理跨会话记忆。action: save | list | search | read | delete | lint。read/delete 需要 filename（如 project_xxx.md）；save 同名自动覆盖；lint 结果自带内容预览，不需要逐条 read',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['save', 'list', 'search', 'read', 'delete', 'lint'] },
        name: { type: 'string', description: 'save 时的记忆名称' },
        description: { type: 'string', description: 'save 时的一句话描述' },
        type: { type: 'string', enum: ['user', 'feedback', 'project', 'reference'] },
        content: { type: 'string', description: 'save 时的记忆内容' },
        query: { type: 'string', description: 'search 时的搜索关键词' },
        filename: {
          type: 'string',
          description: 'read/delete 时的文件名，如 project_deploy-process.md',
        },
      },
      required: ['action'],
      additionalProperties: false,
    },
    isConcurrencySafe: false,
    isReadOnly: false,
    execute: async (
      args: SaveAction | ListAction | SearchAction | ReadAction | DeleteAction | LintAction,
    ) => {
      switch (args.action) {
        case 'save': {
          return Promise.resolve(executeSaveAction(memoryStore, args));
        }
        case 'list': {
          return Promise.resolve(executeListAction(memoryStore));
        }
        case 'search': {
          return Promise.resolve(executeSearchAction(memoryStore, args));
        }
        case 'read': {
          return Promise.resolve(executeReadAction(memoryStore, args));
        }
        case 'delete': {
          return Promise.resolve(executeDeleteAction(memoryStore, args));
        }
        case 'lint': {
          return Promise.resolve(executeLintAction(memoryStore));
        }
        default:
          return Promise.resolve(`未知操作: ${(args as { action: string }).action}`);
      }
    },
  };
}
