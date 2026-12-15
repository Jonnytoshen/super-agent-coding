import type { LanguageModelUsage } from 'ai';
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * 各家模型的 prompt cache 计费规则（单位：$ / 1M tokens，2026-05 数据）。
 *
 * 命中折扣不是行业默认 10x，每家差异不小：
 * - Claude：cache read = 10% input；write 5min = 125%、1h = 200%
 * - OpenAI：自动缓存，命中折扣按模型分档（4o 系列 50%，GPT-5 / 4.1 系列 25%）
 * - Gemini：cache read = 10% input（explicit 模式按存储时长另收费，这里没列）
 * - DeepSeek：cache hit = 10% miss，没有写入费、没有 TTL 概念
 * - Qwen：implicit 20%、explicit 10%（字段跟 Anthropic 一样是 `cache_control: ephemeral`）
 * - Kimi：自动模式 25%
 * - Doubao：显式 cache，命中价 = 40% miss
 *
 * 加新模型直接扩这张表就行。
 */
export interface ModelPricing {
  input: number; // $ / 1M input tokens (cache miss)
  output: number; // $ / 1M output tokens
  cacheWrite: number; // $ / 1M tokens written to cache
  cacheRead: number; // $ / 1M tokens read from cache (hit)
}

/**
 * 以下模型价格来源于“LLM Pricing”，是公开的官方价格，单位都是 $ / 1M tokens。没有公开价格的模型用
 * mock-model 的价格占位。
 * 数据来源：https://llmpricing.dev/
 */
export const PRICE_TABLE: Record<string, ModelPricing> = {
  // Anthropic (最新的 Claude 5 系列)
  'claude-fable-5-2': { input: 8.0, output: 40.0, cacheWrite: 10.0, cacheRead: 0.2 },
  'claude-opus-5-5': { input: 4, output: 20, cacheWrite: 5.0, cacheRead: 0.2 },
  'claude-sonnet-5-5': { input: 2.0, output: 10.0, cacheWrite: 2.5, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheWrite: 0.13, cacheRead: 0.01 },
  // OpenAI (最新的 GPT-5 系列)
  'gpt-6.2-astra': { input: 8.0, output: 40.0, cacheWrite: 10.0, cacheRead: 0.4 },
  'gpt-6.2-sol': { input: 2.0, output: 10.0, cacheWrite: 2.5, cacheRead: 0.1 },
  'gpt-6.1-terra': { input: 1.0, output: 5.0, cacheWrite: 1.25, cacheRead: 0.05 },
  'gpt-6-luna': { input: 0.1, output: 0.5, cacheWrite: 0.13, cacheRead: 0.01 },
  // Gemini (最新的 Gemini 4 系列)
  'gemini-4-neon': { input: 3.0, output: 15.0, cacheWrite: 3.0, cacheRead: 0.15 },
  'gemini-4-hydrogen': { input: 1.5, output: 7.5, cacheWrite: 1.5, cacheRead: 0.075 },
  'gemini-4-carbon': { input: 4.0, output: 20.0, cacheWrite: 4.0, cacheRead: 0.2 },
  'gemini-4-argon': { input: 4.0, output: 20.0, cacheWrite: 4.0, cacheRead: 0.2 },
  // DeepSeek (最新的 DeepSeek V4 系列, Pro 0813, Flash 1214)
  'deepseek-v4-pro': { input: 0.66, output: 1.98, cacheWrite: 0.66, cacheRead: 0.022 },
  'deepseek-flash': { input: 0.15, output: 0.6, cacheWrite: 0.15, cacheRead: 0.003 },
  // Qwen (最新的 Qwen 3.8 系列)
  'qwen3.8-max': { input: 1.78, output: 5.33, cacheWrite: 2.22, cacheRead: 0.22 },
  'qwen3.8-flash': { input: 0.11, output: 0.38, cacheWrite: 0.18, cacheRead: 0.014 },
  // Kimi (最新的 Kimi K3.1 系列)
  'kimi-k3.1-pro': { input: 1.94, output: 10.17, cacheWrite: 1.94, cacheRead: 0.19 },
  // MiniMax (最新的 MiniMax-M3 系列)
  'MiniMax-M3': { input: 0.3, output: 1.2, cacheWrite: 0.3, cacheRead: 0.06 },
  'MiniMax-M3.1-Flash': { input: 0.15, output: 0.6, cacheWrite: 0.15, cacheRead: 0.03 },
  // GLM (最新的 GLM-5.3 系列)
  'glm-5.3': { input: 1.2, output: 4.18, cacheWrite: 0, cacheRead: 0.3 },
  'glm-5.3-flash': { input: 0.12, output: 0.42, cacheWrite: 0, cacheRead: 0.034 },
  // Mock model (for testing and development, use Claude Haiku pricing as placeholder)
  'mock-model': { input: 0.1, output: 0.5, cacheWrite: 0.13, cacheRead: 0.01 },
};

export interface StepUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export interface StepRecord extends StepUsage {
  ts: number;
  model: string;
  cost: number;
}

export class UsageTracker {
  private steps: StepRecord[] = [];
  private logPath?: string;

  constructor(logPath?: string) {
    this.logPath = logPath;
    if (logPath) mkdirSync(dirname(logPath), { recursive: true });
  }

  record(model: string, usage: StepUsage): StepRecord {
    const cost = computeCost(model, usage);
    const record: StepRecord = { ts: Date.now(), model, cost, ...usage };
    this.steps.push(record);

    if (this.logPath) {
      appendFileSync(this.logPath, JSON.stringify(record) + '\n');
    }
    return record;
  }

  totals() {
    const t = this.steps.reduce(
      (a, s) => ({
        inputTokens: a.inputTokens + s.inputTokens,
        outputTokens: a.outputTokens + s.outputTokens,
        cacheReadTokens: a.cacheReadTokens + s.cacheReadTokens,
        cacheWriteTokens: a.cacheWriteTokens + s.cacheWriteTokens,
        cost: a.cost + s.cost,
      }),
      { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, cost: 0 },
    );
    const totalInputLike = t.inputTokens + t.cacheReadTokens + t.cacheWriteTokens;
    const hitRate = totalInputLike > 0 ? t.cacheReadTokens / totalInputLike : 0;
    // 没有 cache 时的"假想成本"：把所有 input-like token 当成 miss 全付
    const baselineCost = (() => {
      let c = 0;
      for (const s of this.steps) {
        const p = PRICE_TABLE[s.model] || PRICE_TABLE['mock-model'];
        const inputLike = s.inputTokens + s.cacheReadTokens + s.cacheWriteTokens;
        c += (inputLike * p.input) / 1_000_000;
        c += (s.outputTokens * p.output) / 1_000_000;
      }
      return c;
    })();
    return {
      ...t,
      hitRate,
      baselineCost,
      savedCost: baselineCost - t.cost,
      steps: this.steps.length,
    };
  }

  recent(n: number): StepRecord[] {
    return this.steps.slice(-n);
  }
}

export function computeCost(model: string, usage: StepUsage): number {
  const p = PRICE_TABLE[model] || PRICE_TABLE['mock-model'];
  return (
    (usage.inputTokens * p.input +
      usage.outputTokens * p.output +
      usage.cacheReadTokens * p.cacheRead +
      usage.cacheWriteTokens * p.cacheWrite) /
    1_000_000
  );
}

/**
 * 把 LanguageModelUsage 转成 StepUsage，方便累加和计算成本。
 *
 * AI SDK v7 在 SDK 层把各家 usage 归一化成了同一种口径，但各厂商的原始字段语义差异很大，做精确统计时必须清楚这层映射。
 *
 * v7 的统一结构：
 *
 * ```
 * usage: {
 *   inputTokens,                    // 总输入，含缓存读写
 *   inputTokenDetails: { noCacheTokens, cacheReadTokens, cacheWriteTokens },
 *   outputTokens,                   // 总输出，含 reasoning
 *   outputTokenDetails: { textTokens, reasoningTokens },
 *   totalTokens,                    // 厂商上报，不一定等于 input+output
 *   raw,                            // 厂商原始 usage
 * }
 * ```
 *
 * v7 有几个破坏性变化，直接影响 agent 统计：
 *
 * - 顶层的 cachedInputTokens 和 reasoningTokens 已被移除，改用 inputTokenDetails.cacheReadTokens
 * 和 outputTokenDetails.reasoningTokens。旧写法会静默变成 undefined，已经有开源项目因此丢了缓存和推理统计。
 * - result.usage 现在是所有 step 的总和，result.finalStep.usage 才是最后一步，totalUsage 已弃用。
 * v6 里 usage 只是最后一步，从 v6 升级时最容易踩这个坑。
 * - Anthropic 的 providerMetadata.anthropic.cacheCreationInputTokens 被移除，缓存写入改读 inputTokenDetails.cacheWriteTokens。
 * 原始 Anthropic usage（含 5 分钟/1 小时缓存的细分）仍在 finalStep.providerMetadata.anthropic.usage。
 */
export function normalizeUsage(usage: LanguageModelUsage): StepUsage {
  if (!usage) return { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

  const cacheRead = usage.inputTokenDetails?.cacheReadTokens ?? 0;
  const cacheWrite = usage.inputTokenDetails?.cacheWriteTokens ?? 0;
  const inputTokens = Math.max((usage.inputTokens ?? 0) - cacheRead - cacheWrite, 0);
  const outputTokens = usage.outputTokens ?? 0;

  return {
    inputTokens,
    outputTokens,
    cacheReadTokens: cacheRead,
    cacheWriteTokens: cacheWrite,
  };
}
