/**
 * Skill loader for managing and parsing skill definitions from the `.skills` directory.
 *
 * 整个 skill 系统最关键的设计——**渐进式加载**:
 *
 * - **Level 1** 启动时只加载 frontmatter（name + description + when_to_use，每个 skill 大概 100 token）；
 * - **Level 2** 用户激活后才加载完整内容；
 * - **Level 3** skill 目录下的参考文件按需用 Read 工具读取。
 *
 * 未激活的 skill 只注入名称和描述（让模型知道还有哪些可以用），激活了才把全文塞进 system prompt。
 *
 * 支持了 `when_to_use` 字段——frontmatter 里写上 `when_to_use`，`parseFrontmatter` 会把它解析出来存到
 * `SkillDefinition.whenToUse`。在 `buildPromptSection` 列出未激活 skill 时，如果有 `whenToUse` 就会
 * 追加一个 (适用场景: ...) 的提示，模型看到后能更准确地判断什么时候该建议用户激活。
 */
import matter from 'gray-matter';
import fs from 'node:fs';
import path from 'node:path';

export interface SkillDefinition {
  name: string;
  description: string;
  whenToUse?: string;
  content: string;
  dirPath: string;
}

const SKILLS_DIR = '.skills';
const SKILL_FILE = 'SKILL.md';

// gray-matter 默认会 eval `---js` front matter；skill 来自不可信目录，必须禁用。
const rejectJs = {
  parse: () => {
    throw new Error('不支持 js front matter');
  },
};
const MATTER_OPTIONS = { engines: { js: rejectJs, javascript: rejectJs } };

const MAX_FIELD_CHARS = 200;
const MAX_CONTENT_CHARS = 20_000;

// 折叠换行并截断，避免 skill 元数据伪造 prompt 段落。
function oneLine(text: string, max = MAX_FIELD_CHARS): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max)}...` : flat;
}

export class SkillLoader {
  private readonly baseDir: string;
  private skills = new Map<string, SkillDefinition>();

  constructor(baseDir = '.') {
    this.baseDir = baseDir;
  }

  private get skillsDir(): string {
    return path.join(this.baseDir, SKILLS_DIR);
  }

  load(): SkillDefinition[] {
    this.skills.clear();
    if (!fs.existsSync(this.skillsDir)) return [];

    const entries = fs.readdirSync(this.skillsDir, { withFileTypes: true });
    for (const entry of entries) {
      // 符号链接目录的 Dirent.isDirectory() 为 false，需要跟随链接判断
      if (!entry.isDirectory() && !(entry.isSymbolicLink() && this.isDir(entry.name))) continue;
      const skillFile = path.join(this.skillsDir, entry.name, SKILL_FILE);
      if (!fs.existsSync(skillFile)) continue;

      let parsed: ReturnType<SkillLoader['parseFrontmatter']>;
      try {
        parsed = this.parseFrontmatter(entry.name, fs.readFileSync(skillFile, 'utf-8'));
      } catch (err) {
        console.warn(`[skills] 跳过 ${entry.name}：${(err as Error).message}`);
        continue;
      }
      if (!parsed) continue;

      const skill: SkillDefinition = {
        name: entry.name,
        description: parsed.description,
        whenToUse: parsed.whenToUse,
        content: parsed.content,
        dirPath: path.join(this.skillsDir, entry.name),
      };
      this.skills.set(skill.name, skill);
    }

    return this.list();
  }

  private isDir(name: string): boolean {
    try {
      return fs.statSync(path.join(this.skillsDir, name)).isDirectory();
    } catch {
      return false;
    }
  }

  list(): SkillDefinition[] {
    return Array.from(this.skills.values());
  }

  get(name: string): SkillDefinition | undefined {
    return this.skills.get(name);
  }

  buildPromptSection(activeSkills: Set<string>): string | null {
    if (this.skills.size === 0) return null;

    const lines: string[] = [];

    if (activeSkills.size > 0) {
      for (const name of activeSkills) {
        const skill = this.skills.get(name);
        if (!skill) continue;
        lines.push(`[激活的 Skill: ${oneLine(skill.name)}]`);
        lines.push(`(参考文件目录: ${JSON.stringify(skill.dirPath)}，需要时用 read_file 读取)`);
        lines.push(
          skill.content.length > MAX_CONTENT_CHARS
            ? `${skill.content.slice(0, MAX_CONTENT_CHARS)}\n...(已截断)`
            : skill.content,
        );
        lines.push('');
      }
    }

    const available = this.list()
      .filter((s) => !activeSkills.has(s.name))
      .map((s) => {
        const hint = s.whenToUse ? ` (适用场景: ${oneLine(s.whenToUse)})` : '';
        return `  /${oneLine(s.name)} — ${oneLine(s.description)}${hint}`;
      });

    if (available.length > 0) {
      lines.push('可用的 Skills（输入 /skill load <name> 激活）：');
      lines.push(...available);
    }

    return lines.length > 0 ? lines.join('\n') : null;
  }

  private parseFrontmatter(
    name: string,
    raw: string,
  ): Omit<SkillDefinition, 'name' | 'dirPath'> | null {
    const { data, content } = matter(raw, MATTER_OPTIONS);

    if (typeof data.description !== 'string' || !data.description.trim()) {
      console.warn(`[skills] 跳过 ${name}：front matter 缺少字符串类型的 description`);
      return null;
    }
    if (data.when_to_use !== undefined && typeof data.when_to_use !== 'string') {
      console.warn(`[skills] 跳过 ${name}：when_to_use 必须是字符串`);
      return null;
    }

    return {
      description: data.description,
      whenToUse: data.when_to_use || undefined,
      content,
    };
  }
}
