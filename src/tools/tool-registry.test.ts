import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ToolRegistry, type ToolDefinition } from './tool-registry';

function makeTool(name: string): ToolDefinition {
  return {
    name,
    description: name,
    parameters: { type: 'object', properties: {} },
    execute: () => Promise.resolve('ok'),
  };
}

describe('ToolRegistry registration', () => {
  it('rejects a duplicate name and keeps the original tool', () => {
    const registry = new ToolRegistry();
    const original = makeTool('echo');
    registry.register(original);

    assert.throws(() => registry.register(makeTool('echo')), /echo.*已存在/);
    assert.equal(registry.get('echo'), original);
  });

  it('validates a batch before mutating the registry', () => {
    const registry = new ToolRegistry();

    assert.throws(() => registry.register(makeTool('first'), makeTool('first')), /first.*已存在/);
    assert.equal(registry.get('first'), undefined);
  });

  it('does not overwrite a tool already registered by another caller', () => {
    const registry = new ToolRegistry();
    const original = makeTool('echo');
    registry.register(original);

    assert.throws(() => registry.register(makeTool('new'), makeTool('echo')), /echo.*已存在/);
    assert.equal(registry.get('new'), undefined);
    assert.equal(registry.get('echo'), original);
  });
});
