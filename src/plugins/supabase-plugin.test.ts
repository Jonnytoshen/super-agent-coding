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
