import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CommandContext } from './command';
import { createDispatcher } from './command';
import { createSkillCommands } from './skill';
import type { SkillDefinition, SkillLoader } from '../skills/loader';

const demo: SkillDefinition = {
  name: 'demo',
  description: 'demo skill',
  content: 'body',
  dirPath: '.skills/demo',
};

function setup() {
  const loader = {
    list: () => [demo],
    get: (name: string) => (name === 'demo' ? demo : undefined),
  } as unknown as SkillLoader;
  const active = new Set<string>();
  const dispatch = createDispatcher(createSkillCommands(loader, active));
  const ctx = {} as CommandContext;
  return { active, dispatch, ctx };
}

function silently<T>(fn: () => T): T {
  const log = console.log;
  console.log = () => {};
  try {
    return fn();
  } finally {
    console.log = log;
  }
}

describe('skill commands', () => {
  it('loads and unloads a skill', () => {
    const { active, dispatch, ctx } = setup();
    assert.equal(
      silently(() => dispatch('/skill load demo', ctx)),
      true,
    );
    assert.ok(active.has('demo'));
    silently(() => dispatch('/skill unload demo', ctx));
    assert.ok(!active.has('demo'));
  });

  it('does not activate an unknown skill', () => {
    const { active, dispatch, ctx } = setup();
    silently(() => dispatch('/skill load nope', ctx));
    assert.equal(active.size, 0);
  });

  it('shows usage instead of forwarding load/unload without a name', () => {
    const { dispatch, ctx } = setup();
    assert.equal(
      silently(() => dispatch('/skill load', ctx)),
      true,
    );
    assert.equal(
      silently(() => dispatch('/skill unload', ctx)),
      true,
    );
  });

  it('ignores unknown slash commands', () => {
    const { dispatch, ctx } = setup();
    assert.equal(dispatch('/nothing', ctx), false);
  });

  it('does not let a skill shadow a built-in command', () => {
    for (const name of ['cache', 'plugin']) {
      const shadowingSkill: SkillDefinition = { ...demo, name };
      const loader = {
        list: () => [shadowingSkill],
        get: (skillName: string) => (skillName === name ? shadowingSkill : undefined),
      } as unknown as SkillLoader;
      const active = new Set<string>();
      const warn = console.warn;
      console.warn = () => {};
      const dispatch = createDispatcher(createSkillCommands(loader, active));
      console.warn = warn;
      assert.equal(dispatch(`/${name}`, {} as CommandContext), false);
      assert.equal(dispatch(`/${name} load demo`, {} as CommandContext), false);
      assert.equal(active.size, 0);
    }
  });
});
