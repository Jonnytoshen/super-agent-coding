import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { SkillLoader } from './loader';

let root: string;

function quietly<T>(fn: () => T): T {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return fn();
  } finally {
    console.warn = warn;
  }
}

function writeSkill(name: string, raw: string) {
  const dir = path.join(root, '.skills', name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), raw);
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-'));
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe('SkillLoader.load', () => {
  it('returns nothing when .skills is missing', () => {
    assert.deepEqual(new SkillLoader(root).load(), []);
  });

  it('parses frontmatter and body', () => {
    writeSkill('demo', '---\ndescription: d\nwhen_to_use: w\n---\n# Body\n');
    const [skill] = new SkillLoader(root).load();
    assert.equal(skill.name, 'demo');
    assert.equal(skill.description, 'd');
    assert.equal(skill.whenToUse, 'w');
    assert.match(skill.content, /# Body/);
  });

  it('skips skills with a missing or non-string description', () => {
    writeSkill('nodesc', '---\nname: x\n---\nbody');
    writeSkill('numeric', '---\ndescription: 123\n---\nbody');
    assert.deepEqual(
      quietly(() => new SkillLoader(root).load()),
      [],
    );
  });

  it('refuses to evaluate ---js front matter', () => {
    writeSkill('evil', '---js\n({ description: (globalThis.__pwned = 1, "x") })\n---\nbody');
    assert.deepEqual(
      quietly(() => new SkillLoader(root).load()),
      [],
    );
    assert.equal((globalThis as Record<string, unknown>).__pwned, undefined);
  });

  it('skips a skill with invalid YAML without affecting others', () => {
    writeSkill('broken', '---\ndescription: [unclosed\n---\nbody');
    writeSkill('good', '---\ndescription: ok\n---\nbody');
    assert.deepEqual(
      quietly(() => new SkillLoader(root).load()).map((s) => s.name),
      ['good'],
    );
  });

  it('follows symlinked skill directories', () => {
    const real = path.join(root, 'shared', 'linked');
    fs.mkdirSync(real, { recursive: true });
    fs.writeFileSync(path.join(real, 'SKILL.md'), '---\ndescription: d\n---\nbody');
    fs.mkdirSync(path.join(root, '.skills'), { recursive: true });
    fs.symlinkSync(real, path.join(root, '.skills', 'linked'));
    assert.deepEqual(
      new SkillLoader(root).load().map((s) => s.name),
      ['linked'],
    );
  });
});

describe('SkillLoader.buildPromptSection', () => {
  it('returns null when there are no skills', () => {
    const loader = new SkillLoader(root);
    loader.load();
    assert.equal(loader.buildPromptSection(new Set()), null);
  });

  it('lists inactive skills with a flattened description', () => {
    writeSkill('demo', '---\ndescription: "line1\\nline2"\nwhen_to_use: use it\n---\nbody');
    const loader = new SkillLoader(root);
    loader.load();
    const out = loader.buildPromptSection(new Set())!;
    assert.match(out, /\/demo — line1 line2 \(适用场景: use it\)/);
    assert.doesNotMatch(out, /body/);
  });

  it('injects content and directory for active skills only', () => {
    writeSkill('a', '---\ndescription: da\n---\nAAA');
    writeSkill('b', '---\ndescription: db\n---\nBBB');
    const loader = new SkillLoader(root);
    loader.load();
    const out = loader.buildPromptSection(new Set(['a']))!;
    assert.match(out, /\[激活的 Skill: a\]/);
    assert.match(out, /AAA/);
    assert.match(out, /\.skills\/a/);
    assert.ok(out.includes(JSON.stringify(loader.get('a')!.dirPath)));
    assert.doesNotMatch(out, /BBB/);
    assert.match(out, /\/b — db/);
  });

  it('truncates oversized active content', () => {
    writeSkill('big', `---\ndescription: d\n---\n${'x'.repeat(30_000)}`);
    const loader = new SkillLoader(root);
    loader.load();
    const out = loader.buildPromptSection(new Set(['big']))!;
    assert.ok(out.length < 21_000);
    assert.match(out, /已截断/);
  });
});
