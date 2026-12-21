import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CommandContext } from './command';
import { createPluginCommands } from './plugin';
import type { PluginDefinition, PluginManager } from '../plugins';

const demoPlugin: PluginDefinition = {
  name: 'demo',
  version: '1.0.0',
  description: 'demo plugin',
  activate() {},
};

async function withMutedConsole<T>(fn: () => T | Promise<T>): Promise<T> {
  const log = console.log;
  console.log = () => {};
  try {
    return await fn();
  } finally {
    console.log = log;
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe('plugin commands', () => {
  it('waits for /plugin load before asking for the next input', async () => {
    const pending = deferred<string[]>();
    const pluginManager = {
      get: () => undefined,
      load: () => pending.promise,
    } as unknown as PluginManager;
    let asks = 0;
    const ctx = { ask: () => asks++ } as unknown as CommandContext;
    const handler = createPluginCommands(pluginManager, new Map([['demo', demoPlugin]]))[1];

    await withMutedConsole(async () => {
      const result = handler('/plugin load demo', ctx);
      assert.equal(result, 'async');
      assert.equal(asks, 0);

      pending.resolve(['demo__echo']);
      await flushMicrotasks();
      assert.equal(asks, 1);
    });
  });

  it('waits for /plugin unload before asking for the next input', async () => {
    const pending = deferred<boolean>();
    const pluginManager = {
      unload: () => pending.promise,
    } as unknown as PluginManager;
    let asks = 0;
    const ctx = { ask: () => asks++ } as unknown as CommandContext;
    const handler = createPluginCommands(pluginManager, new Map())[2];

    await withMutedConsole(async () => {
      const result = handler('/plugin unload demo', ctx);
      assert.equal(result, 'async');
      assert.equal(asks, 0);

      pending.resolve(true);
      await flushMicrotasks();
      assert.equal(asks, 1);
    });
  });
});
