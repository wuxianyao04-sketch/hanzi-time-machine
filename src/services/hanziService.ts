import { pinyin } from 'pinyin-pro';
import {
  DEFAULT_ERAS_META,
  type AtlasEntry,
  type AtlasLibrarySummary,
  type CharacterEntry,
  type CharacterIndexItem,
  type CharacterPack,
  type CreationMethod,
  type LibraryIndex,
  type ScriptEraId,
} from '../types/hanzi';
import { getCachedAiCharacter } from './aiService';

const STUDIO_STORAGE_KEY = 'htm_studio_custom_chars_v1';
const CJK_REGEX = /[\u4e00-\u9fff]/;

let curatedMapCache: Map<string, CharacterEntry> | null = null;
let indexCache: CharacterIndexItem[] | null = null;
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
          indexItems.push({ ...item, originEra: item.originEra ?? 'oracle', source: 'curated' });
        }
        const packRes = await fetch(resolvePublicUrl(packMeta.path));
        if (packRes.ok) {
          const pack = (await packRes.json()) as CharacterPack;
          for (const ch of pack.characters) {
            const originEra = ch.originEra ?? ch.stages?.[0]?.id ?? 'oracle';
            map.set(ch.char, { ...ch, originEra, source: 'curated' });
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

/**
 * 加载 3,500《通用规范汉字表》一级常用字轻量总索引（约 157 KB，gzip 后 ~40 KB）。
 */
export async function loadAtlasIndex(): Promise<AtlasLibrarySummary> {
  if (atlasSummaryCache) {
    return atlasSummaryCache;
  }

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
    for (const item of items) {
      lookup.set(item.char, item);
    }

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
  if (shardCache.has(shardId)) {
    return shardCache.get(shardId) ?? null;
  }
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

export async function getAllAvailableIndexItems(): Promise<CharacterIndexItem[]> {
  const { index } = await loadCuratedLibrary();
  const studioChars = loadStudioCharacters();
  const studioItems: CharacterIndexItem[] = studioChars.map((c) => ({
    char: c.char,
    pinyin: c.pinyins[0] || '',
    creationMethod: c.creationMethod,
    category: c.category || '字库工坊',
    originEra: c.originEra ?? c.stages?.[0]?.id ?? 'oracle',
    source: 'studio',
  }));

  const seen = new Set(studioItems.map((i) => i.char));
  return [...studioItems, ...index.filter((i) => !seen.has(i.char))];
}

/**
 * L2 本地全字库兜底构建（针对 3,500 一级常用字之外的生僻字）。
 */
export function buildLocalFallbackCharacter(char: string): CharacterEntry {
  const rawMultiple = pinyin(char, { multiple: true, type: 'array' });
  const uniquePinyins = Array.from(new Set(rawMultiple.filter(Boolean)));
  const pinyins = uniquePinyins.length > 0 ? uniquePinyins : [pinyin(char) || '—'];

  // 未收录的生僻字从楷书（或隶楷两体）动态起步，不虚构甲骨文
  const stages = DEFAULT_ERAS_META.slice(3).map((meta) => ({
    ...meta,
    svgPaths: [],
    evolutionNote:
      meta.id === 'regular'
        ? `「${char}」字已接入全字库标准楷书笔顺引擎，可在右侧「笔顺描红」面板演练书写。`
        : `「${char}」字超出 3,500 一级常用字范围，当前展示两汉隶变至楷书的字形演进，可启用 AI 引擎实时考据字源。`,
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
    etymologyStory: `「${char}」字属于 3,500 一级常用字之外的扩展汉字（已支持 9,500+ 字标准笔顺演示、手写描红纠错与语音朗读）。如需查看深度字源考据，可在右上角「⋯ → AI 字源引擎」中一键解析，或在「字库工坊」中录入五体 SVG 矢量路径。`,
    memoryTip: '先看右侧笔顺演示，再点击「手写描红」亲手写一遍记忆更牢。',
    commonWords: [
      {
        word: `${char}字`,
        pinyin: `${pinyins[0]} zì`,
        meaning: `汉字「${char}」，可开启 AI 引擎自动补充更多高频组词。`,
      },
    ],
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

  // 2. 命中 L1 精绘五体典藏字库（20 字）
  const { entries } = await loadCuratedLibrary();
  const curated = entries.get(char);
  if (curated) return curated;

  // 3. 命中 L3 本地 AI 缓存
  const aiCached = getCachedAiCharacter(char);
  if (aiCached) return aiCached;

  // 4. 命中 3,500 一级常用字动态朝代分片库（按需加载 1 个分片）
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

  // 5. L2 扩展全字库兜底（覆盖剩余 6,000+ 生僻字）
  return buildLocalFallbackCharacter(char);
}
