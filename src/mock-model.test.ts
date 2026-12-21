import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ModelMessage } from 'ai';
import { agentLoop } from './agent/loop';
import { createMockModel } from './mock-model';
import { ToolRegistry } from './tools';

function withMutedConsole<T>(fn: () => Promise<T>): Promise<T> {
  const log = console.log;
  const stdout = process.stdout;
  const write = stdout.write.bind(stdout);
  console.log = () => {};
  stdout.write = () => true;
  return fn().finally(() => {
    console.log = log;
    stdout.write = write;
  });
}

describe('mock model tool availability', () => {
  it('does not call a plugin tool that is not registered', async () => {
    const messages: ModelMessage[] = [{ role: 'user', content: '数据库' }];

    await withMutedConsole(() =>
      agentLoop(createMockModel(), new ToolRegistry(), messages, 'test', undefined),
    );

    const serialized = JSON.stringify(messages);
    assert.doesNotMatch(serialized, /AI_NoSuchToolError/);
    assert.doesNotMatch(serialized, /supabase__list_tables/);
    assert.match(serialized, /"role":"assistant"/);
  });
});
