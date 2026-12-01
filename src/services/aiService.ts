import { DEFAULT_ERAS_META, type AiConfig, type CharacterEntry, type CreationMethod } from '../types/hanzi';

const AI_CONFIG_KEY = 'htm_ai_config_v1';
const AI_CACHE_KEY = 'htm_ai_char_cache_v1';

const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: false,
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  model: 'deepseek-chat',
};

export function loadAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    return { ...DEFAULT_AI_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export function saveAiConfig(config: AiConfig): void {
  localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(config));
}

export function getCachedAiCharacter(char: string): CharacterEntry | null {
  try {
    const raw = localStorage.getItem(AI_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, CharacterEntry>;
    return map[char] ?? null;
  } catch {
    return null;
  }
}

function saveCachedAiCharacter(entry: CharacterEntry): void {
  try {
    const raw = localStorage.getItem(AI_CACHE_KEY);
    const map: Record<string, CharacterEntry> = raw ? JSON.parse(raw) : {};
    map[entry.char] = entry;
    localStorage.setItem(AI_CACHE_KEY, JSON.stringify(map));
  } catch {
    // 忽略本地存储空间不足错误
  }
}

function extractJsonObject(text: string): Record<string, unknown> {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('AI 返回内容中未包含有效 JSON 对象');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

export async function testAiConnection(config: AiConfig): Promise<{ ok: boolean; message: string }> {
  if (!config.baseUrl.trim() || !config.apiKey.trim() || !config.model.trim()) {
    return { ok: false, message: '请先填写完整的 API Base URL、API Key 与模型名称。' };
  }
  const endpoint = `${config.baseUrl.replace(/\/$/, '')}/chat/completions`;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: config.model.trim(),
        messages: [{ role: 'user', content: '请仅回复「连接成功」四个字。' }],
        max_tokens: 24,
        temperature: 0,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, message: `请求失败 (${res.status})：${errText.slice(0, 120)}` };
    }
    return { ok: true, message: '连接成功！已解锁全汉字实时字源与典故 AI 引擎。' };
  } catch (err) {
    return {
      ok: false,
      message: `无法连接到接口（可能受 CORS 或网络影响）：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function fetchAiCharacterEnrichment(
  char: string,
  baseEntry: CharacterEntry,
  config: AiConfig
): Promise<CharacterEntry> {
  const cached = getCachedAiCharacter(char);
  if (cached) return cached;

  if (!config.enabled || !config.apiKey.trim()) {
    throw new Error('AI 扩展尚未启用或未配置 API Key');
  }

  const endpoint = `${config.baseUrl.replace(/\/$/, '')}/chat/completions`;
  const prompt = `你是一位严谨而生动的新中式汉字文字学专家。请为汉字「${char}」生成结构化 JSON 数据（不要输出任何额外说明或 Markdown，只返回合法 JSON）：
{
  "radical": "部首",
  "strokeCount": 8,
  "structure": "独体字/左右结构/上下结构/半包围结构/全包围结构之一",
  "creationMethod": "象形/指事/会意/形声之一",
  "coreMeaning": "一句话概括本义（20字以内）",
  "etymologyStory": "生动且考据严谨的字源演变故事与典故（120-180字）",
  "memoryTip": "朗朗上口的记字口诀（20字以内）",
  "culturalQuote": { "text": "包含该字或契合意境的经典古诗词名句", "source": "朝代·作者《篇名》" },
  "eraNotes": {
    "oracle": "商代甲骨文时期特点（35字以内，若无甲骨文可注明早期源流）",
    "bronze": "西周金文时期特点（35字以内）",
    "seal": "秦代小篆时期特点（35字以内）",
    "clerical": "两汉隶书时期特点（35字以内）",
    "regular": "现代楷书结构特点（35字以内）"
  },
  "commonWords": [
    { "word": "词语1", "pinyin": "pīn yīn", "meaning": "释义", "example": "例句" },
    { "word": "词语2", "pinyin": "pīn yīn", "meaning": "释义", "example": "例句" },
    { "word": "词语3", "pinyin": "pīn yīn", "meaning": "释义", "example": "例句" }
  ],
  "idioms": [
    { "word": "成语1", "pinyin": "chéng yǔ", "meaning": "释义" },
    { "word": "成语2", "pinyin": "chéng yǔ", "meaning": "释义" }
  ]
}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: config.model.trim(),
      messages: [
        { role: 'system', content: '你是专业文字学顾问，严格按要求输出纯 JSON。' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.4,
    }),
  });

  if (!res.ok) {
    throw new Error(`AI 服务请求失败 (${res.status})`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('AI 未返回有效内容');
  }

  const parsed = extractJsonObject(content);
  const validMethods: CreationMethod[] = ['象形', '指事', '会意', '形声'];
  const method = validMethods.includes(parsed.creationMethod as CreationMethod)
    ? (parsed.creationMethod as CreationMethod)
    : baseEntry.creationMethod;

  const eraNotes = (parsed.eraNotes ?? {}) as Record<string, string>;
  const existingStages =
    baseEntry.stages && baseEntry.stages.length > 0
      ? baseEntry.stages
      : DEFAULT_ERAS_META.map((meta) => ({ ...meta, svgPaths: [], evolutionNote: '' }));
  const stages = existingStages.map((st) => ({
    ...st,
    evolutionNote:
      eraNotes[st.id] ||
      st.evolutionNote ||
      `「${char}」字在${st.dynasty}${st.name}阶段完成了向后世字形过渡的重要演变。`,
  }));

  const enriched: CharacterEntry = {
    ...baseEntry,
    radical: typeof parsed.radical === 'string' && parsed.radical ? parsed.radical : baseEntry.radical,
    strokeCount:
      typeof parsed.strokeCount === 'number' && parsed.strokeCount > 0
        ? Math.round(parsed.strokeCount)
        : baseEntry.strokeCount,
    structure:
      typeof parsed.structure === 'string' && parsed.structure ? parsed.structure : baseEntry.structure,
    creationMethod: method,
    coreMeaning:
      typeof parsed.coreMeaning === 'string' && parsed.coreMeaning
        ? parsed.coreMeaning
        : baseEntry.coreMeaning,
    etymologyStory:
      typeof parsed.etymologyStory === 'string' && parsed.etymologyStory
        ? parsed.etymologyStory
        : baseEntry.etymologyStory,
    memoryTip: typeof parsed.memoryTip === 'string' ? parsed.memoryTip : baseEntry.memoryTip,
    culturalQuote:
      parsed.culturalQuote &&
      typeof (parsed.culturalQuote as { text?: string }).text === 'string'
        ? (parsed.culturalQuote as { text: string; source: string })
        : baseEntry.culturalQuote,
    stages,
    commonWords: Array.isArray(parsed.commonWords) && parsed.commonWords.length > 0
      ? (parsed.commonWords as CharacterEntry['commonWords'])
      : baseEntry.commonWords,
    idioms: Array.isArray(parsed.idioms) && parsed.idioms.length > 0
      ? (parsed.idioms as CharacterEntry['idioms'])
      : baseEntry.idioms,
    source: 'ai',
  };

  saveCachedAiCharacter(enriched);
  return enriched;
}
