import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createShutdown } from './shutdown';

describe('createShutdown', () => {
  it('runs each cleanup task once across concurrent and repeated calls', async () => {
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const shutdown = createShutdown([
      {
        name: 'slow',
        run: async () => {
          calls++;
          await gate;
        },
      },
    ]);

    const first = shutdown();
    const second = shutdown();
    assert.equal(first, second);
    release();
    await Promise.all([first, second]);
    await shutdown();
    assert.equal(calls, 1);
  });

  it('continues after a task fails and logs the failure', async () => {
    const visited: string[] = [];
    const originalError = console.error;
    const errors: string[] = [];
    console.error = (...args: unknown[]) => errors.push(args.map(String).join(' '));
    try {
      const shutdown = createShutdown([
        {
          name: 'first',
          run: () => {
            visited.push('first');
            throw new Error('boom');
          },
        },
        {
          name: 'second',
          run: async () => {
            await Promise.resolve();
            visited.push('second');
          },
        },
      ]);
      await shutdown();
    } finally {
      console.error = originalError;
    }

    assert.deepEqual(visited, ['first', 'second']);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /first.*boom/);
  });
});
