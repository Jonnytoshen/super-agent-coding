import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ToolRegistry } from '../tools';
import { PluginManager } from './manager';
import { supabasePlugin } from './supabase-plugin';
import type { PluginConfig } from './types';

function withMutedConsole<T>(fn: () => Promise<T>): Promise<T> {
  const log = console.log;
  const error = console.error;
  console.log = () => {};
  console.error = () => {};
  return fn().finally(() => {
    console.log = log;
    console.error = error;
  });
}

async function loadSupabase(config: PluginConfig) {
  const registry = new ToolRegistry();
  const manager = new PluginManager(registry);
  await withMutedConsole(() => manager.load(supabasePlugin, config));
  return registry;
}

describe('supabase plugin configuration', () => {
  it('uses mock data when either URL or key is missing', async () => {
    const incompleteConfigs: PluginConfig[] = [
      { supabaseUrl: '', supabaseKey: '' },
      { supabaseUrl: '', supabaseKey: 'key' },
      { supabaseUrl: 'https://example.supabase.co', supabaseKey: '' },
    ];

    for (const config of incompleteConfigs) {
      const registry = await loadSupabase(config);
      const result = await registry.get('supabase__list_tables')?.execute({});
      const payload = JSON.parse(result as string) as { tables: string[] };
      assert.ok(payload.tables.includes('users'));
    }
  });

  it('fails closed when both credentials are configured but real mode is unimplemented', async () => {
    const registry = await loadSupabase({
      supabaseUrl: 'https://example.supabase.co',
      supabaseKey: 'key',
    });

    for (const [name, input] of [
      ['supabase__list_tables', {}],
      ['supabase__query', { table: 'users' }],
      ['supabase__insert', { table: 'users', data: { name: 'test' } }],
    ] as const) {
      await assert.rejects(
        registry.get(name)?.execute(input) ?? Promise.resolve(),
        /真实模式尚未实现/,
      );
    }
  });
});

describe('supabase mock query', () => {
  async function mockRegistry() {
    return loadSupabase({ supabaseUrl: '', supabaseKey: '' });
  }

  it('rejects prototype-chain and unknown table names', async () => {
    const registry = await mockRegistry();
    const query = registry.get('supabase__query');

    for (const table of ['__proto__', 'constructor', 'missing']) {
      await assert.rejects(query?.execute({ table }) ?? Promise.resolve(), /未知的 Mock 表/);
    }
  });

  it('validates limit and where before reading rows', async () => {
    const registry = await mockRegistry();
    const query = registry.get('supabase__query');

    for (const limit of [0, -1, 1.5]) {
      await assert.rejects(
        query?.execute({ table: 'users', limit }) ?? Promise.resolve(),
        /limit 必须是正整数/,
      );
    }
    await assert.rejects(
      query?.execute({ table: 'users', where: 'role' }) ?? Promise.resolve(),
      /where 必须使用 field=value 格式/,
    );
  });

  it('applies select projection after filtering and limiting', async () => {
    const registry = await mockRegistry();
    const result = await registry
      .get('supabase__query')
      ?.execute({ table: 'users', select: 'id, name', where: 'role=user', limit: 1 });
    const payload = JSON.parse(result as string) as {
      rows: Array<Record<string, unknown>>;
      total: number;
    };

    assert.equal(payload.total, 2);
    assert.deepEqual(payload.rows, [{ id: 2, name: '李四' }]);
    assert.deepEqual(Object.keys(payload.rows[0]), ['id', 'name']);
  });

  it('rejects unknown select columns instead of returning misleading data', async () => {
    const registry = await mockRegistry();
    await assert.rejects(
      registry.get('supabase__query')?.execute({ table: 'users', select: 'id, password' }) ??
        Promise.resolve(),
      /select 包含未知字段: password/,
    );
  });
});
