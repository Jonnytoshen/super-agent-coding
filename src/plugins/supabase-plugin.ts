/**
 * Supabase 插件
 * 提供对 Supabase 数据库的基本操作能力，包括查询表列表、执行查询和插入数据。
 * 支持 Mock 模式，当未配置 SUPABASE_URL / SUPABASE_KEY 时使用。
 */
import type { SafeAny } from '../types';
import type { PluginApi, PluginDefinition } from './types';

function realModeUnavailable(): Promise<never> {
  return Promise.reject(new Error('Supabase 真实模式尚未实现，本次调用未访问或修改远端数据库'));
}

export const supabasePlugin: PluginDefinition = {
  name: 'supabase',
  version: '1.0.0',
  description: '提供 Supabase 数据库操作能力（query / insert / list_tables）',
  config: {
    supabaseUrl: '${SUPABASE_URL}',
    supabaseKey: '${SUPABASE_KEY}',
  },

  activate(api: PluginApi) {
    const config = api.getConfig();
    const url = config.supabaseUrl as string;
    const key = config.supabaseKey as string;
    const useMock = !url || !key;

    if (useMock) {
      api.log('未配置 SUPABASE_URL / SUPABASE_KEY，使用 Mock 模式');
    }

    api.registerTools([
      {
        name: 'list_tables',
        description: '列出数据库中所有表',
        parameters: { type: 'object', properties: {}, required: [] },
        isConcurrencySafe: true,
        isReadOnly: true,
        execute: () => {
          if (!useMock) return realModeUnavailable();
          return Promise.resolve(
            JSON.stringify({
              tables: ['users', 'posts', 'comments', 'sessions'],
              note: 'Mock 模式 — 真实 Supabase 连接尚未实现，本次仅返回本地示例数据',
            }),
          );
        },
      },
      {
        name: 'query',
        description: '查询指定表的数据，支持 select / where / limit',
        parameters: {
          type: 'object',
          properties: {
            table: { type: 'string', description: '表名' },
            select: { type: 'string', description: '查询字段，默认 *' },
            where: { type: 'string', description: '过滤条件，如 status=active' },
            limit: { type: 'number', description: '返回条数限制，默认 10' },
          },
          required: ['table'],
        },
        isConcurrencySafe: true,
        isReadOnly: true,
        execute: (input: { table: string; select?: string; where?: string; limit?: number }) => {
          if (!useMock) return realModeUnavailable();
          const { table, where, limit = 10 } = input;
          const mockData: Record<string, SafeAny[]> = {
            users: [
              { id: 1, name: '张三', email: 'zhang@example.com', role: 'admin' },
              { id: 2, name: '李四', email: 'li@example.com', role: 'user' },
              { id: 3, name: '王五', email: 'wang@example.com', role: 'user' },
            ],
            posts: [
              { id: 1, title: 'Agent 开发入门', author_id: 1, status: 'published' },
              { id: 2, title: 'Plugin 架构设计', author_id: 1, status: 'draft' },
            ],
            comments: [{ id: 1, post_id: 1, user_id: 2, content: '写得不错！' }],
            sessions: [{ id: 'sess-001', user_id: 1, created_at: '2026-05-01T10:00:00Z' }],
          };
          const rows = mockData[table] || [];
          let filtered = rows;
          if (where) {
            const [field, value] = where.split('=');
            filtered = rows.filter((r) => String(r[field]) === value);
          }
          return Promise.resolve(
            JSON.stringify({
              table,
              rows: filtered.slice(0, limit),
              total: filtered.length,
            }),
          );
        },
      },
      {
        name: 'insert',
        description: '向指定表插入一条记录',
        parameters: {
          type: 'object',
          properties: {
            table: { type: 'string', description: '表名' },
            data: { type: 'object', description: '要插入的数据' },
          },
          required: ['table', 'data'],
        },
        isConcurrencySafe: false,
        isReadOnly: false,
        execute: (input: { table: string; data: Record<string, unknown> }) => {
          if (!useMock) return realModeUnavailable();
          const { table, data } = input;
          return Promise.resolve(
            JSON.stringify({
              success: true,
              table,
              inserted: { id: Math.floor(Math.random() * 1000), ...data },
              note: 'Mock 模式',
            }),
          );
        },
      },
    ]);

    api.log(`已注册 3 个工具（list_tables / query / insert）`);
  },

  destroy() {
    console.log('  [plugin:supabase] 连接已释放');
  },
};
