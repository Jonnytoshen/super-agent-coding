/**
 * Skill 命令处理器，支持列出、加载和卸载技能。
 *
 * 包含以下命令：
 *   /skill list          列出所有可用技能
 *   /skill load <name>   加载指定技能
 *   /skill unload <name> 卸载指定技能
 *   /<skill-name>        直接激活并触发指定技能
 */
import type { ModelMessage } from 'ai';
import type { SkillLoader } from '../skills/loader';
import type { CommandHandler } from './command';
import { agentLoop } from '../agent/loop';

// 内置命令优先匹配，同名 skill 只能通过 /skill load 激活。
const BUILTIN_COMMANDS = new Set([
  'context',
  'usage',
  'compact',
  'cache',
  'sim',
  'defend',
  'status',
  'dream',
  'memory',
  'rag',
  'skill',
  'exit',
]);

export function createSkillCommands(
  skillLoader: SkillLoader,
  activeSkills: Set<string>,
): CommandHandler[] {
  for (const s of skillLoader.list()) {
    if (BUILTIN_COMMANDS.has(s.name)) {
      console.warn(`[skills] ${s.name} 与内置命令 /${s.name} 同名，/${s.name} 不会触发该 skill`);
    }
  }

  return [
    // /skill list
    (cmd) => {
      if (cmd !== '/skill' && cmd !== '/skill list') return false;
      const skills = skillLoader.list();
      if (skills.length === 0) {
        console.log(
          '\n[skills] 没有找到任何 skill。在 .skills/ 目录下创建 skill-name/SKILL.md 即可。\n',
        );
        return true;
      }
      console.log(`\n[skills] 共 ${skills.length} 个可用：`);
      for (const s of skills) {
        const active = activeSkills.has(s.name) ? ' ✓ 已激活' : '';
        console.log(`  /${s.name} — ${s.description}${active}`);
        if (s.whenToUse) console.log(`    适用场景: ${s.whenToUse}`);
      }
      console.log('');
      return true;
    },

    // /skill load | /skill unload（缺少名称）
    (cmd) => {
      if (!/^\/skill\s+(load|unload)$/.test(cmd)) return false;
      console.log(`\n[skills] 用法: /skill load <name> 或 /skill unload <name>\n`);
      return true;
    },

    // /skill load <name>
    (cmd) => {
      const match = cmd.match(/^\/skill\s+load\s+(\S+)$/);
      if (!match) return false;
      const name = match[1];
      const skill = skillLoader.get(name);
      if (!skill) {
        console.log(`\n[skills] 找不到 skill: ${name}\n`);
        return true;
      }
      activeSkills.add(name);
      console.log(`\n[skills] 已激活: ${name} — ${skill.description}\n`);
      return true;
    },

    // /skill unload <name>
    (cmd) => {
      const match = cmd.match(/^\/skill\s+unload\s+(\S+)$/);
      if (!match) return false;
      const name = match[1];
      if (!activeSkills.has(name)) {
        console.log(`\n[skills] ${name} 未激活\n`);
        return true;
      }
      activeSkills.delete(name);
      console.log(`\n[skills] 已卸载: ${name}\n`);
      return true;
    },

    // /<skill-name> — 直接用 /code-review 激活并触发
    (cmd, ctx) => {
      if (!cmd.startsWith('/')) return false;
      const name = cmd.slice(1).split(/\s+/)[0];
      if (BUILTIN_COMMANDS.has(name)) return false;
      const skill = skillLoader.get(name);
      if (!skill) return false;

      activeSkills.add(name);
      console.log(`\n[skills] 激活 ${name}，开始执行...`);

      // skill 全文已通过 system prompt 注入，这里只发触发语，避免重复占用 token
      const args = cmd.slice(name.length + 1).trim();
      const content = args
        ? `请按已激活的 skill「${name}」执行。\n\n用户指令: ${args}`
        : `请按已激活的 skill「${name}」执行。`;

      const userMsg: ModelMessage = { role: 'user', content };
      ctx.messages.push(userMsg);
      ctx.timestamps.set(ctx.messages.length - 1, Date.now());
      ctx.sessionStore.append(userMsg);

      const currentSystem = ctx.builder.build(ctx.makePromptCtx());
      const beforeLen = ctx.messages.length;

      agentLoop(ctx.model, ctx.registry, ctx.messages, currentSystem, ctx.usageTracker)
        .catch((err) => {
          console.log(`\n[skills] 执行 skill 时出错: ${err.message}\n`);
        })
        .finally(() => {
          // 失败前已完成的 assistant/tool 消息也要落盘，否则 --continue 会丢失。
          const newMessages = ctx.messages.slice(beforeLen);
          const now = Date.now();
          for (let i = beforeLen; i < ctx.messages.length; i++) ctx.timestamps.set(i, now);
          ctx.sessionStore.appendAll(newMessages);
          ctx.ask();
        });

      return 'async';
    },
  ];
}
