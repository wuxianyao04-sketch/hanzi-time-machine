import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  Download,
  MoreHorizontal,
  PlusCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import type { CharacterIndexItem } from '../types/hanzi';

interface HeaderSearchProps {
  currentChar: string;
  availableChars: CharacterIndexItem[];
  totalAtlasCount: number;
  aiEnabled: boolean;
  onSelectChar: (char: string) => void;
  onOpenAtlasModal: () => void;
  onOpenAiModal: () => void;
  onOpenStudioModal: () => void;
  onOpenBookmarkModal: () => void;
}

export function HeaderSearch({
  currentChar,
  availableChars,
  totalAtlasCount,
  aiEnabled,
  onSelectChar,
  onOpenAtlasModal,
  onOpenAiModal,
  onOpenStudioModal,
  onOpenBookmarkModal,
}: HeaderSearchProps) {
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [errorHint, setErrorHint] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    const match = trimmed.match(/[\u4e00-\u9fff]/);
    if (!match) {
      setErrorHint('请输入中文汉字，例如：马、象、创、龙');
      return;
    }
    setErrorHint(null);
    onSelectChar(match[0]);
    setQuery('');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#1F1C18]/8 bg-[#F7F3EB]/90 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* 第一行：品牌 + 极简搜索 + 3500字库 + 藏书票 + 更多 */}
        <div className="flex items-center justify-between gap-2.5 py-2.5">
          <button
            type="button"
            onClick={() => onSelectChar('日')}
            className="group flex shrink-0 items-center gap-2 text-left focus:outline-none"
          >
            <div className="seal-stamp-solid flex h-8 w-8 items-center justify-center rounded-md font-serif-sc text-[11px] font-bold leading-none transition-transform group-hover:scale-105">
              <span>
                汉<br />时
              </span>
            </div>
            <h1 className="font-serif-sc text-base font-bold tracking-wider text-[#1F1C18] sm:text-xl">
              汉字时光机
            </h1>
          </button>

          {/* 居中单胶囊搜索框 */}
          <form onSubmit={handleSubmit} className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8175]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (errorHint) setErrorHint(null);
              }}
              placeholder="搜 3500 常用字…"
              aria-label="搜索汉字"
              className="w-full rounded-full border border-[#1F1C18]/12 bg-[#FCF9F2] py-1.5 pr-8 pl-8 text-sm text-[#1F1C18] placeholder-[#8A8175] transition focus:border-[#B83B2A]/60 focus:ring-2 focus:ring-[#B83B2A]/10 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="启程探索"
              className="absolute top-1/2 right-1 flex h-6.5 w-6.5 -translate-y-1/2 items-center justify-center rounded-full text-[#5C554C] transition hover:bg-[#B83B2A] hover:text-[#FCF9F2]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          {/* 右侧极简入口 */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenAtlasModal}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#1F1C18]/14 bg-[#FCF9F2] px-2.5 py-1.5 text-xs font-medium text-[#1F1C18] transition hover:border-[#B83B2A]/45 hover:text-[#B83B2A] sm:px-3"
              title="按起源朝代浏览全部 3,500 常用汉字"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#B83B2A]" />
              <span className="hidden sm:inline">
                {totalAtlasCount > 0 ? `${totalAtlasCount}字库` : '字库'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenBookmarkModal}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#B83B2A]/28 bg-[#FCF9F2] px-2.5 py-1.5 text-xs font-medium text-[#B83B2A] transition hover:bg-[#B83B2A] hover:text-[#FCF9F2] sm:px-3"
              title="生成高清汉字时光藏书票"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">藏书票</span>
            </button>

            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="更多工具"
                title="字库工坊与 AI 设置"
                className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#1F1C18]/12 bg-[#FCF9F2] text-[#5C554C] transition hover:border-[#1F1C18]/30 hover:text-[#1F1C18]"
              >
                <MoreHorizontal className="h-4 w-4" />
                {aiEnabled && (
                  <span
                    className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#3A6B5C]"
                    title="AI 字源引擎已启用"
                  />
                )}
              </button>

              {menuOpen && (
                <div className="museum-card absolute right-0 mt-2 w-48 overflow-hidden rounded-xl p-1.5 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAtlasModal();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-[#1F1C18] transition hover:bg-[#EFE8DA]/80"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#9A7B4F]" />
                    <div>
                      <div className="font-medium">按朝代浏览 3500 字</div>
                      <div className="text-[10px] text-[#8A8175]">甲骨/金文/小篆/隶/楷分类</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenStudioModal();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-[#1F1C18] transition hover:bg-[#EFE8DA]/80"
                  >
                    <PlusCircle className="h-3.5 w-3.5 text-[#3A6B5C]" />
                    <div>
                      <div className="font-medium">字库工坊</div>
                      <div className="text-[10px] text-[#8A8175]">零代码扩展五体矢量</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAiModal();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-[#1F1C18] transition hover:bg-[#EFE8DA]/80"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#B83B2A]" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between font-medium">
                        <span>AI 字源引擎</span>
                        {aiEnabled && (
                          <span className="rounded bg-[#3A6B5C]/15 px-1.5 py-0.5 text-[9px] text-[#2A5245]">
                            已开启
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#8A8175]">解析任意生僻字典故</div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {errorHint && <p className="pb-1.5 text-center text-xs text-[#B83B2A]">{errorHint}</p>}

        {/* 第二行：精绘五体单字对称快切带 */}
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-[#1F1C18]/6 py-1.5 lg:justify-center">
          {availableChars.map((item) => {
            const isSelected = item.char === currentChar;
            return (
              <button
                key={item.char}
                type="button"
                onClick={() => onSelectChar(item.char)}
                className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-serif-sc text-[15px] transition ${
                  isSelected
                    ? 'bg-[#B83B2A] font-bold text-[#FCF9F2] shadow-xs'
                    : 'text-[#4A443C] hover:bg-[#1F1C18]/6 hover:text-[#1F1C18]'
                }`}
                title={`${item.char}（${item.pinyin}）· 精绘五体形变`}
              >
                {item.char}
                {item.source === 'studio' && !isSelected && (
                  <span className="absolute right-1 bottom-1 h-1 w-1 rounded-full bg-[#3A6B5C]" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
