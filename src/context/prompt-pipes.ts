import type { MemoryStore } from '../memory/store';
import type { PromptContext } from './prompt-builder';
import type { VectorStore } from '../rag/store';
import type { SkillLoader } from '../skills/loader';

export function memoryContext(memoryStore: MemoryStore): (ctx: PromptContext) => string | null {
  return () => memoryStore.buildPromptSection();
}

const MAX_LISTED_SOURCES = 10;

export function ragContext(vectorStore: VectorStore): (ctx: PromptContext) => string | null {
  return () => {
    const size = vectorStore.size();
    if (size === 0) return null;
    const sources = vectorStore.sources();
    const listed = sources.slice(0, MAX_LISTED_SOURCES).join(', ');
    const more =
      sources.length > MAX_LISTED_SOURCES
        ? `，另有 ${sources.length - MAX_LISTED_SOURCES} 个来源`
        : '';
    return `[知识库] 已导入 ${size} 个文档片段（来源: ${listed}${more}）。使用 rag_search 工具搜索知识库。`;
  };
}

export function skillContext(
  skillLoader: SkillLoader,
  activeSkills: Set<string>,
): (ctx: PromptContext) => string | null {
  return () => skillLoader.buildPromptSection(activeSkills);
}
