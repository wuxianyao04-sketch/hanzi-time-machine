import { useState, type FormEvent } from 'react';
import { BookOpenCheck, Download, PlusCircle, Search, Sparkles } from 'lucide-react';
import type { CharacterIndexItem } from '../types/hanzi';

interface HeaderSearchProps {
  currentChar: string;
  availableChars: CharacterIndexItem[];
  aiEnabled: boolean;
  onSelectChar: (char: string) => void;
  onOpenAiModal: () => void;
  onOpenStudioModal: () => void;
  onOpenBookmarkModal: () => void;
}

const CATEGORIES = ['全部', '天文自然', '生灵万物', '器物建筑', '人文会意'];

export function HeaderSearch({
  currentChar,
  availableChars,
  aiEnabled,
  onSelectChar,
  onOpenAiModal,
  onOpenStudioModal,
  onOpenBookmarkModal,
}: HeaderSearchProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('全部');
  const [errorHint, setErrorHint] = useState<string | null>(null);

  const hasStudioChars = availableChars.some((c) => c.source === 'studio');
  const categories = hasStudioChars ? [...CATEGORIES, '字库工坊'] : CATEGORIES;

  const filteredChars = availableChars.filter((item) => {
    if (activeCategory === '全部') return true;
    if (activeCategory === '字库工坊') return item.source === 'studio';
    return item.category === activeCategory;
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    const match = trimmed.match(/[\u4e00-\u9fff]/);
    if (!match) {
      setErrorHint('请输入至少一个中文汉字（例如：马、象、梦、龙）');
      return;
    }
    setErrorHint(null);
    onSelectChar(match[0]);
    setQuery('');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#1F1C18]/10 bg-[#F7F3EB]/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* 品牌印章与标题 */}
          <button
            type="button"
            onClick={() => onSelectChar('日')}
            className="group flex items-center gap-3 text-left focus:outline-none"
          >
            <div className="seal-stamp-solid flex h-11 w-11 shrink-0 items-center justify-center rounded-lg font-serif-sc text-sm font-bold tracking-widest transition-transform group-hover:scale-105">
              <span className="leading-none">
                汉<br />时
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif-sc text-xl font-bold tracking-wider text-[#1F1C18] sm:text-2xl">
                  汉字时光机
                </h1>
                <span className="hidden rounded border border-[#B83B2A]/30 bg-[#B83B2A]/8 px-1.5 py-0.5 text-[10px] font-medium tracking-wider text-[#B83B2A] sm:inline-block">
                  数字人文展陈
                </span>
              </div>
              <p className="text-xs tracking-wide text-[#5C554C]">
                输入任意汉字 · 穿梭三千年五体形变与文明字源
              </p>
            </div>
          </button>

          {/* 汉字检索引擎 */}
          <form
            onSubmit={handleSubmit}
            className="order-3 flex w-full items-center gap-2 lg:order-2 lg:w-auto lg:min-w-[360px]"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A8175]" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (errorHint) setErrorHint(null);
                }}
                placeholder="输入任意汉字，如：象、马、创、龙…"
                aria-label="搜索汉字"
                className="w-full rounded-full border border-[#1F1C18]/18 bg-[#FCF9F2] py-2 pr-4 pl-10 text-sm text-[#1F1C18] placeholder-[#8A8175] shadow-xs transition focus:border-[#B83B2A] focus:ring-2 focus:ring-[#B83B2A]/15 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-full bg-[#1F1C18] px-4 py-2 text-sm font-medium text-[#FCF9F2] transition hover:bg-[#B83B2A] active:scale-95"
            >
              启程探索
            </button>
          </form>

          {/* 右侧功能入口 */}
          <div className="order-2 flex items-center gap-2 lg:order-3">
            <button
              type="button"
              onClick={onOpenStudioModal}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#3A6B5C]/30 bg-[#3A6B5C]/8 px-3 py-1.5 text-xs font-medium text-[#2A5245] transition hover:bg-[#3A6B5C]/15"
              title="内置可视化字库扩展工坊"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">字库工坊</span>
            </button>

            <button
              type="button"
              onClick={onOpenAiModal}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                aiEnabled
                  ? 'border-[#3A6B5C]/40 bg-[#3A6B5C] text-[#FCF9F2]'
                  : 'border-[#1F1C18]/15 bg-[#FCF9F2] text-[#1F1C18] hover:border-[#B83B2A]/40 hover:text-[#B83B2A]'
              }`}
              title="配置可选 AI 大模型实时字源解析"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{aiEnabled ? 'AI 已启用' : 'AI 引擎'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenBookmarkModal}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#B83B2A]/35 bg-[#B83B2A]/8 px-3 py-1.5 text-xs font-medium text-[#B83B2A] transition hover:bg-[#B83B2A] hover:text-[#FCF9F2]"
              title="一键生成高清汉字时光藏书票 PNG"
            >
              <Download className="h-3.5 w-3.5" />
              <span>藏书票</span>
            </button>
          </div>
        </div>

        {errorHint && (
          <p className="mt-2 text-xs text-[#B83B2A]">{errorHint}</p>
        )}

        {/* 典藏字库玉牌快速切换栏 */}
        <div className="mt-3 flex flex-col gap-2 border-t border-[#1F1C18]/8 pt-2.5 sm:flex-row sm:items-center">
          <div className="subtle-scroll flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5">
            <BookOpenCheck className="h-3.5 w-3.5 shrink-0 text-[#9A7B4F]" />
            <span className="shrink-0 text-xs font-medium text-[#5C554C]">典藏字库</span>
            <div className="ml-1 flex shrink-0 items-center gap-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] transition ${
                    activeCategory === cat
                      ? 'bg-[#1F1C18] text-[#FCF9F2]'
                      : 'text-[#5C554C] hover:bg-[#1F1C18]/8'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="subtle-scroll flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
            {filteredChars.map((item) => {
              const isSelected = item.char === currentChar;
              return (
                <button
                  key={item.char}
                  type="button"
                  onClick={() => onSelectChar(item.char)}
                  className={`group relative flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 transition ${
                    isSelected
                      ? 'border-[#B83B2A] bg-[#B83B2A] text-[#FCF9F2] shadow-sm'
                      : 'border-[#1F1C18]/12 bg-[#FCF9F2] text-[#1F1C18] hover:border-[#B83B2A]/45 hover:bg-[#FCF9F2]'
                  }`}
                >
                  <span className="font-serif-sc text-base font-semibold leading-none">
                    {item.char}
                  </span>
                  <span
                    className={`text-[10px] ${
                      isSelected ? 'text-[#FCF9F2]/85' : 'text-[#8A8175]'
                    }`}
                  >
                    {item.pinyin}
                  </span>
                  {item.source === 'studio' && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-[#FCF9F2]' : 'bg-[#3A6B5C]'
                      }`}
                      title="字库工坊自定义汉字"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
