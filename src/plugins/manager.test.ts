import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ToolRegistry, type ToolDefinition } from '../tools';
import { PluginManager } from './manager';
import type { PluginApi, PluginDefinition } from './types';

function makeTool(name: string): ToolDefinition {
  return {
    name,
    description: name,
    parameters: { type: 'object', properties: {} },
    execute: () => Promise.resolve('ok'),
  };
}

function withMutedConsole<T>(fn: () => T | Promise<T>): Promise<T> {
  const log = console.log;
  const error = console.error;
  console.log = () => {};
  console.error = () => {};
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      console.log = log;
      console.error = error;
    });
}

describe('PluginManager', () => {
  it('rolls back registered tools and revokes the API when activation fails', async () => {
    const registry = new ToolRegistry();
    const manager = new PluginManager(registry);
    let apiRef: PluginApi | undefined;
    let destroyCalls = 0;
    const definition: PluginDefinition = {
      name: 'broken',
      version: '1.0.0',
      description: 'broken plugin',
      activate(api) {
        apiRef = api;
        api.registerTools([makeTool('leak')]);
        throw new Error('activation exploded');
      },
      destroy() {
        destroyCalls++;
      },
    };

    await withMutedConsole(async () => {
      await assert.rejects(manager.load(definition), /activation exploded/);
    });

    assert.deepEqual(
      registry.getAll().map((tool) => tool.name),
      [],
    );
    assert.deepEqual(manager.list(), []);
    assert.equal(destroyCalls, 1);
    assert.throws(() => apiRef?.registerTools([makeTool('late')]), /不能再注册工具/);
    assert.equal(registry.get('broken__late'), undefined);
  });

  it('keeps the activation error when cleanup also throws', async () => {
    const registry = new ToolRegistry();
    const manager = new PluginManager(registry);
    const definition: PluginDefinition = {
      name: 'broken',
      version: '1.0.0',
      description: 'broken plugin',
      activate(api) {
        api.registerTools([makeTool('leak')]);
        throw new Error('activation exploded');
      },
      destroy() {
        throw new Error('cleanup exploded');
      },
    };

    await withMutedConsole(async () => {
      await assert.rejects(manager.load(definition), /activation exploded/);
    });
    assert.equal(registry.get('broken__leak'), undefined);
  });

  it('revokes the API after unload', async () => {
    const registry = new ToolRegistry();
    const manager = new PluginManager(registry);
    let apiRef: PluginApi | undefined;
    const definition: PluginDefinition = {
      name: 'demo',
      version: '1.0.0',
      description: 'demo plugin',
      activate(api) {
        apiRef = api;
        api.registerTools([makeTool('echo')]);
      },
    };

    await manager.load(definition);
    await withMutedConsole(() => manager.unload('demo'));
    assert.equal(registry.get('demo__echo'), undefined);
    assert.throws(() => apiRef?.registerTools([makeTool('late')]), /不能再注册工具/);
    assert.equal(registry.get('demo__late'), undefined);
  });
});
