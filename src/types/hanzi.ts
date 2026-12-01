export type ScriptEraId = 'oracle' | 'bronze' | 'seal' | 'clerical' | 'regular';

export type CreationMethod = '象形' | '指事' | '会意' | '形声';

export interface ScriptStage {
  id: ScriptEraId;
  name: string;
  dynasty: string;
  yearLabel: string;
  medium: string;
  accentColor: string;
  svgPaths: string[];
  evolutionNote: string;
}

export interface WordItem {
  word: string;
  pinyin: string;
  meaning: string;
  example?: string;
}

export interface CulturalQuote {
  text: string;
  source: string;
}

export interface CharacterEntry {
  char: string;
  pinyins: string[];
  radical: string;
  strokeCount: number;
  structure: string;
  creationMethod: CreationMethod;
  category: string;
  coreMeaning: string;
  stages?: ScriptStage[];
  etymologyStory: string;
  memoryTip?: string;
  culturalQuote?: CulturalQuote;
  commonWords: WordItem[];
  idioms: WordItem[];
  source: 'curated' | 'studio' | 'local' | 'ai';
}

export interface CharacterIndexItem {
  char: string;
  pinyin: string;
  creationMethod: CreationMethod;
  category: string;
  source?: 'curated' | 'studio';
}

export interface PackIndexEntry {
  packId: string;
  title: string;
  description: string;
  path: string;
  characters: CharacterIndexItem[];
}

export interface LibraryIndex {
  version: string;
  updatedAt: string;
  packs: PackIndexEntry[];
}

export interface CharacterPack {
  packId: string;
  title: string;
  version: string;
  characters: Omit<CharacterEntry, 'source'>[];
}

export interface AiConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export const DEFAULT_ERAS_META: Omit<ScriptStage, 'svgPaths' | 'evolutionNote'>[] = [
  {
    id: 'oracle',
    name: '甲骨文',
    dynasty: '商代晚期',
    yearLabel: '约前1300年',
    medium: '龟甲兽骨',
    accentColor: '#9A7B4F',
  },
  {
    id: 'bronze',
    name: '金文',
    dynasty: '西周至春秋',
    yearLabel: '约前1046年',
    medium: '青铜礼器',
    accentColor: '#3A6B5C',
  },
  {
    id: 'seal',
    name: '小篆',
    dynasty: '秦代统一',
    yearLabel: '前221年',
    medium: '秦刻石简',
    accentColor: '#2C2A29',
  },
  {
    id: 'clerical',
    name: '隶书',
    dynasty: '两汉时期',
    yearLabel: '约前202年',
    medium: '汉碑简牍',
    accentColor: '#475B63',
  },
  {
    id: 'regular',
    name: '楷书',
    dynasty: '魏晋至今',
    yearLabel: '公元220年+',
    medium: '宣纸雕版',
    accentColor: '#1F1C18',
  },
];
