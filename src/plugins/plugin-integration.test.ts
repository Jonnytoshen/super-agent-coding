import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ModelMessage } from 'ai';
import { agentLoop } from '../agent/loop';
import { createMockModel } from '../mock-model';
import { ToolRegistry, type ToolDefinition } from '../tools';
import { PluginManager } from './manager';
import { supabasePlugin } from './supabase-plugin';
import type { PluginConfig, PluginDefinition } from './types';

function makeTool(name: string): ToolDefinition {
  return {
    name,
    description: name,
    parameters: { type: 'object', properties: {} },
    execute: () => Promise.resolve('ok'),
  };
}

async function withMutedConsole<T>(fn: () => Promise<T>): Promise<T> {
  const log = console.log;
  const error = console.error;
  const stdout = process.stdout;
  const write = stdout.write.bind(stdout);
  console.log = () => {};
  console.error = () => {};
  stdout.write = () => true;
  try {
    return await fn();
  } finally {
    console.log = log;
    console.error = error;
    stdout.write = write;
  }
}

describe('plugin system integration', () => {
  it('lets the mock model use a plugin, then stops calling it after unload', async () => {
    const registry = new ToolRegistry();
    const manager = new PluginManager(registry);
    await withMutedConsole(() =>
      manager.load(supabasePlugin, { supabaseUrl: '', supabaseKey: '' }),
    );

    const beforeUnload: ModelMessage[] = [{ role: 'user', content: '有哪些表' }];
    await withMutedConsole(() => agentLoop(createMockModel(), registry, beforeUnload, 'test'));
    const beforeJson = JSON.stringify(beforeUnload);
    assert.match(beforeJson, /supabase__list_tables/);
    assert.doesNotMatch(beforeJson, /AI_NoSuchToolError/);

    await withMutedConsole(() => manager.unload('supabase'));
    assert.equal(registry.get('supabase__list_tables'), undefined);

    const afterUnload: ModelMessage[] = [{ role: 'user', content: '有哪些表' }];
    await withMutedConsole(() => agentLoop(createMockModel(), registry, afterUnload, 'test'));
    const afterJson = JSON.stringify(afterUnload);
    assert.doesNotMatch(afterJson, /supabase__list_tables/);
    assert.doesNotMatch(afterJson, /AI_NoSuchToolError/);
    assert.match(afterJson, /"role":"assistant"/);
  });

  it('resolves environment configs at load time and supports reloading', async () => {
    const variable = 'PLUGIN_INTEGRATION_TEST_TOKEN';
    const previous = process.env[variable];
    const registry = new ToolRegistry();
    const manager = new PluginManager(registry);
    let seenConfig: PluginConfig | undefined;
    const definition: PluginDefinition = {
      name: 'envdemo',
      version: '1.0.0',
      description: 'env config plugin',
      config: { token: `\${${variable}}`, fixed: 'value' },
      activate(api) {
        seenConfig = api.getConfig();
        api.registerTools([makeTool('echo')]);
      },
    };

    try {
      process.env[variable] = 'first';
      await manager.load(definition);
      assert.deepEqual(seenConfig, { token: 'first', fixed: 'value' });
      assert.ok(registry.get('envdemo__echo'));

      await manager.unload('envdemo');
      process.env[variable] = 'second';
      await manager.load(definition);
      assert.deepEqual(seenConfig, { token: 'second', fixed: 'value' });
    } finally {
      if (previous === undefined) delete process.env[variable];
      else process.env[variable] = previous;
    }
  });

  it('rejects duplicate plugin names and unloads every plugin together', async () => {
    const registry = new ToolRegistry();
    const manager = new PluginManager(registry);
    let destroyCalls = 0;
    const first: PluginDefinition = {
      name: 'first',
      version: '1.0.0',
      description: 'first plugin',
      activate(api) {
        api.registerTools([makeTool('one'), makeTool('two')]);
      },
      destroy() {
        destroyCalls++;
      },
    };
    const second: PluginDefinition = {
      name: 'second',
      version: '1.0.0',
      description: 'second plugin',
      activate(api) {
        api.registerTools([makeTool('three')]);
      },
    };

    await manager.load(first);
    await assert.rejects(manager.load(first), /已加载/);
    await manager.load(second);
    await withMutedConsole(() => manager.unloadAll());

    assert.equal(destroyCalls, 1);
    assert.deepEqual(manager.list(), []);
    assert.deepEqual(registry.getAll(), []);
    assert.equal(await manager.unload('missing'), false);
  });
});
