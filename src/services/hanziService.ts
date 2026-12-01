import { pinyin } from 'pinyin-pro';
import {
  DEFAULT_ERAS_META,
  type AtlasEntry,
  type AtlasLibrarySummary,
  type CharacterEntry,
  type CreationMethod,
  type ScriptEraId,
} from '../types/hanzi';
import { getCachedAiCharacter } from './aiService';

const STUDIO_STORAGE_KEY = 'htm_studio_custom_chars_v1';
const CJK_REGEX = /[\u4e00-\u9fff]/;

let atlasSummaryCache: AtlasLibrarySummary | null = null;
let atlasCharLookup: Map<string, AtlasEntry> | null = null;
const shardCache = new Map<number, Record<string, Omit<CharacterEntry, 'source'>>>();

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
  localStorage.setItem(
    STUDIO_STORAGE_KEY,
    JSON.stringify([{ ...entry, source: 'studio' }, ...existing])
  );
}

function resolvePublicUrl(path: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${path.replace(/^\/+/, '')}`;
}

/**
 * 加载 3,500《通用规范汉字表》一级常用字轻量总索引（内置 20 个精绘五体矢量字标记）。
 */
export async function loadAtlasIndex(): Promise<AtlasLibrarySummary> {
  if (atlasSummaryCache) return atlasSummaryCache;

  const empty: AtlasLibrarySummary = {
    totalCount: 0,
    eraCounts: { oracle: 0, bronze: 0, seal: 0, clerical: 0, regular: 0 },
    items: [],
  };

  try {
    const res = await fetch(resolvePublicUrl('data/index_3500.json'));
    if (!res.ok) return empty;
    const raw = (await res.json()) as {
      totalCount: number;
      eraCounts: Record<ScriptEraId, number>;
      items: Array<[string, string, ScriptEraId, CreationMethod, number, string, number, number]>;
    };

    const items: AtlasEntry[] = raw.items.map(
      ([char, py, originEra, creationMethod, strokes, radical, shardId, hasVec]) => ({
        char,
        pinyin: py,
        originEra,
        creationMethod,
        strokes,
        radical,
        shardId,
        hasVector: hasVec === 1,
      })
    );

    const lookup = new Map<string, AtlasEntry>();
    for (const item of items) lookup.set(item.char, item);

    atlasCharLookup = lookup;
    atlasSummaryCache = {
      totalCount: raw.totalCount,
      eraCounts: {
        oracle: raw.eraCounts.oracle ?? 0,
        bronze: raw.eraCounts.bronze ?? 0,
        seal: raw.eraCounts.seal ?? 0,
        clerical: raw.eraCounts.clerical ?? 0,
        regular: raw.eraCounts.regular ?? 0,
      },
      items,
    };
    return atlasSummaryCache;
  } catch {
    return empty;
  }
}

async function loadShard(
  shardId: number
): Promise<Record<string, Omit<CharacterEntry, 'source'>> | null> {
  if (shardCache.has(shardId)) return shardCache.get(shardId) ?? null;
  const padded = String(shardId).padStart(2, '0');
  try {
    const res = await fetch(resolvePublicUrl(`data/shards/shard_${padded}.json`));
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, Omit<CharacterEntry, 'source'>>;
    shardCache.set(shardId, data);
    return data;
  } catch {
    return null;
  }
}

/**
 * L2 本地兜底构建（针对 3,500 一级常用字之外的生僻字）。
 */
export function buildLocalFallbackCharacter(char: string): CharacterEntry {
  const rawMultiple = pinyin(char, { multiple: true, type: 'array' });
  const uniquePinyins = Array.from(new Set(rawMultiple.filter(Boolean)));
  const pinyins = uniquePinyins.length > 0 ? uniquePinyins : [pinyin(char) || '—'];

  const stages = DEFAULT_ERAS_META.slice(3).map((meta) => ({
    ...meta,
    svgPaths: [],
    evolutionNote:
      meta.id === 'regular'
        ? `「${char}」字已接入全字库标准楷书笔顺引擎，可在右侧「笔顺描红」面板演练书写。`
        : `「${char}」字超出 3,500 一级常用字范围，当前展示两汉隶变至楷书演进，可启用 AI 引擎实时考据字源。`,
  }));

  return {
    char,
    pinyins,
    radical: '扩展汉字',
    strokeCount: 0,
    structure: '通用规范汉字',
    creationMethod: '形声',
    category: '扩展汉字实时检索',
    originEra: 'clerical',
    coreMeaning: `已即时解析「${char}」的读音与标准笔顺；启用 AI 引擎可解锁深度字源典故。`,
    stages,
    etymologyStory: `「${char}」字属于 3,500 一级常用字之外的扩展汉字（已支持 9,500+ 字标准笔顺演示、手写描红纠错与语音朗读）。如需深度字源考据，可在右上角「⋯ → AI 字源引擎」中一键解析，或在「字库工坊」中录入五体矢量路径。`,
    memoryTip: '先看右侧笔顺演示，再点击「手写描红」亲手写一遍记忆更牢。',
    commonWords: [{ word: `${char}字`, pinyin: `${pinyins[0]} zì`, meaning: `汉字「${char}」。` }],
    idioms: [],
    source: 'local',
  };
}

export async function resolveCharacter(rawInput: string): Promise<CharacterEntry | null> {
  const char = extractFirstChineseChar(rawInput);
  if (!char) return null;

  // 1. 优先命中「字库工坊」自定义新增/精修汉字
  const studioEntry = loadStudioCharacters().find((c) => c.char === char);
  if (studioEntry) return studioEntry;

  // 2. 命中 L3 本地 AI 缓存（若用户已用 AI 深化过某字，优先展示深化结果）
  const aiCached = getCachedAiCharacter(char);
  if (aiCached) return aiCached;

  // 3. 命中 3,500 一级常用字分片库（含 20 个精绘五体矢量字）
  await loadAtlasIndex();
  const atlasMeta = atlasCharLookup?.get(char);
  if (atlasMeta) {
    const shard = await loadShard(atlasMeta.shardId);
    const hit = shard?.[char];
    if (hit) {
      return {
        ...hit,
        originEra: hit.originEra ?? atlasMeta.originEra,
        source: atlasMeta.hasVector ? 'curated' : 'atlas',
      };
    }
  }

  // 4. L2 扩展全字库兜底（覆盖剩余 6,000+ 生僻字）
  return buildLocalFallbackCharacter(char);
}
