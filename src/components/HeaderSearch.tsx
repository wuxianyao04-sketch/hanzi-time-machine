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

interface HeaderSearchProps {
  totalAtlasCount: number;
  aiEnabled: boolean;
  onSelectChar: (char: string) => void;
  onOpenAtlasModal: () => void;
  onOpenAiModal: () => void;
  onOpenStudioModal: () => void;
  onOpenBookmarkModal: () => void;
}

export function HeaderSearch({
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
      <div className="mx-auto max-w-6xl px-3.5 sm:px-6">
        {/* 桌面端极简单行；手机端自动换行为“品牌+工具”与“宽大搜索栏”，避免拥挤与自动缩放 */}
        <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-2 py-2.5 sm:flex-nowrap">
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
            <h1 className="font-serif-sc text-lg font-bold tracking-wider text-[#1F1C18] sm:text-xl">
              汉字时光机
            </h1>
          </button>

          {/* 搜索胶囊（移动端 text-base 16px 防止 iOS 点击输入框自动缩放页面） */}
          <form
            onSubmit={handleSubmit}
            className="relative order-3 w-full sm:order-2 sm:flex-1 sm:max-w-sm"
          >
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A8175] sm:left-3 sm:h-3.5 sm:w-3.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (errorHint) setErrorHint(null);
              }}
              placeholder="搜 3500 常用字，如：马、象、德、铁…"
              aria-label="搜索汉字"
              className="w-full rounded-full border border-[#1F1C18]/12 bg-[#FCF9F2] py-1.5 pr-9 pl-9.5 text-base text-[#1F1C18] placeholder-[#8A8175] transition focus:border-[#B83B2A]/60 focus:ring-2 focus:ring-[#B83B2A]/10 focus:outline-none sm:pl-8.5 sm:text-sm"
            />
            <button
              type="submit"
              aria-label="启程探索"
              className="absolute top-1/2 right-1 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#5C554C] transition hover:bg-[#B83B2A] hover:text-[#FCF9F2]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          {/* 右侧极简入口 */}
          <div className="order-2 flex shrink-0 items-center gap-1.5 sm:order-3">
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

        {errorHint && <p className="pb-2 text-center text-xs text-[#B83B2A]">{errorHint}</p>}
      </div>
    </header>
  );
}
