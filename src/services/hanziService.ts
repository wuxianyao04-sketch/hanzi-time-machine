import { pinyin } from 'pinyin-pro';
import {
  DEFAULT_ERAS_META,
  type CharacterEntry,
  type CharacterIndexItem,
  type CharacterPack,
  type LibraryIndex,
} from '../types/hanzi';
import { getCachedAiCharacter } from './aiService';

const STUDIO_STORAGE_KEY = 'htm_studio_custom_chars_v1';
const CJK_REGEX = /[\u4e00-\u9fff]/;

let curatedMapCache: Map<string, CharacterEntry> | null = null;
let indexCache: CharacterIndexItem[] | null = null;

export function extractFirstChineseChar(input: string): string | null {
  const match = input.match(CJK_REGEX);
  return match ? match[0] : null;
}

export function loadStudioCharacters(): CharacterEntry[] {
  try {
    const raw = localStorage.getItem(STUDIO_STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as CharacterEntry[];
    return Array.isArray(list) ? list.map((c) => ({ ...c, source: 'studio' as const })) : [];
  } catch {
    return [];
  }
}

export function saveStudioCharacter(entry: CharacterEntry): void {
  const existing = loadStudioCharacters().filter((c) => c.char !== entry.char);
  const next: CharacterEntry[] = [{ ...entry, source: 'studio' }, ...existing];
  localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(next));
}

export function removeStudioCharacter(char: string): void {
  const next = loadStudioCharacters().filter((c) => c.char !== char);
  localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(next));
}

function resolvePublicUrl(path: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${path.replace(/^\/+/, '')}`;
}

export async function loadCuratedLibrary(): Promise<{
  entries: Map<string, CharacterEntry>;
  index: CharacterIndexItem[];
}> {
  if (curatedMapCache && indexCache) {
    return { entries: curatedMapCache, index: indexCache };
  }

  const map = new Map<string, CharacterEntry>();
  const indexItems: CharacterIndexItem[] = [];

  try {
    const idxRes = await fetch(resolvePublicUrl('data/index.json'));
    if (idxRes.ok) {
      const idxData = (await idxRes.json()) as LibraryIndex;
      for (const packMeta of idxData.packs) {
        for (const item of packMeta.characters) {
          indexItems.push({ ...item, source: 'curated' });
        }
        const packRes = await fetch(resolvePublicUrl(packMeta.path));
        if (packRes.ok) {
          const pack = (await packRes.json()) as CharacterPack;
          for (const ch of pack.characters) {
            map.set(ch.char, { ...ch, source: 'curated' });
          }
        }
      }
    }
  } catch {
    // 单元测试或无 fetch 环境安全降级
  }

  curatedMapCache = map;
  indexCache = indexItems;
  return { entries: map, index: indexItems };
}

export async function getAllAvailableIndexItems(): Promise<CharacterIndexItem[]> {
  const { index } = await loadCuratedLibrary();
  const studioChars = loadStudioCharacters();
  const studioItems: CharacterIndexItem[] = studioChars.map((c) => ({
    char: c.char,
    pinyin: c.pinyins[0] || '',
    creationMethod: c.creationMethod,
    category: c.category || '字库工坊',
    source: 'studio',
  }));

  const seen = new Set(studioItems.map((i) => i.char));
  return [...studioItems, ...index.filter((i) => !seen.has(i.char))];
}

/**
 * L2 本地全字库兜底构建：对任意 9,500+ 常用汉字即时解析拼音、多音字与基础演变轴。
 */
export function buildLocalFallbackCharacter(char: string): CharacterEntry {
  const rawMultiple = pinyin(char, { multiple: true, type: 'array' });
  const uniquePinyins = Array.from(new Set(rawMultiple.filter(Boolean)));
  const pinyins = uniquePinyins.length > 0 ? uniquePinyins : [pinyin(char) || '—'];

  const stages = DEFAULT_ERAS_META.map((meta) => ({
    ...meta,
    svgPaths: [],
    evolutionNote:
      meta.id === 'regular'
        ? `「${char}」字已接入全字库标准楷书笔顺引擎，可在右侧「笔顺与手写描红」面板逐笔演练并评分。`
        : `「${char}」字暂未收录五体精绘 SVG 矢量轮廓，当前展示${meta.dynasty}${meta.name}时空风貌；您可在右上角「AI 引擎」一键实时补全深度字源典故，或在「字库工坊」中扩展五体 SVG！`,
  }));

  return {
    char,
    pinyins,
    radical: '全字库',
    strokeCount: 0,
    structure: '通用规范汉字',
    creationMethod: '形声',
    category: '全字库实时检索',
    coreMeaning: `已通过 L2 本地全字库即时解析「${char}」的读音与标准笔顺；启用 L3 AI 引擎可解锁深度字源典故。`,
    stages,
    etymologyStory: `「${char}」字属于系统 L2 泛化全字库实时响应汉字（支持 9,500+ 汉字标准笔顺演示、手写描红纠错与普通话语音朗读）。如需查看该字的深度甲骨/金文字源演变考据、历史典故与古诗词名句，可点击右上角「AI 引擎」接入大模型一键生成，或进入「字库工坊」录入五体 SVG 矢量路径并永久沉淀至本地字库。`,
    memoryTip: '先看右侧笔顺演示，再切换「手写描红」亲手写一遍记忆更牢！',
    commonWords: [
      {
        word: `${char}字`,
        pinyin: `${pinyins[0]} zì`,
        meaning: `汉字「${char}」本身，可点击右侧 AI 扩展获取更多高频组词。`,
      },
    ],
    idioms: [
      {
        word: '温故知新',
        pinyin: 'wēn gù zhī xīn',
        meaning: '启用 L3 AI 引擎后，将自动匹配包含该字的经典成语与历史典故。',
      },
    ],
    source: 'local',
  };
}

export async function resolveCharacter(rawInput: string): Promise<CharacterEntry | null> {
  const char = extractFirstChineseChar(rawInput);
  if (!char) return null;

  // 1. 优先命中「字库工坊」自定义新增/精修汉字（便于答辩现场展示即时扩库）
  const studioEntry = loadStudioCharacters().find((c) => c.char === char);
  if (studioEntry) return studioEntry;

  // 2. 命中 L1 精选典藏字库
  const { entries } = await loadCuratedLibrary();
  const curated = entries.get(char);
  if (curated) return curated;

  // 3. 命中 L3 本地 AI 缓存
  const aiCached = getCachedAiCharacter(char);
  if (aiCached) return aiCached;

  // 4. L2 全字库实时兜底
  return buildLocalFallbackCharacter(char);
}
