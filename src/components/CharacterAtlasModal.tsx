import { useMemo, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Search, Sparkles, X } from 'lucide-react';
import { ERA_LABEL_MAP, type AtlasLibrarySummary, type ScriptEraId } from '../types/hanzi';

interface CharacterAtlasModalProps {
  isOpen: boolean;
  atlas: AtlasLibrarySummary | null;
  currentChar: string;
  onClose: () => void;
  onSelectChar: (char: string) => void;
}

type EraFilter = 'all' | 'vector' | ScriptEraId;

const PAGE_SIZE = 80;

const ERA_FILTERS: { id: EraFilter; label: string }[] = [
  { id: 'all', label: '全部常用字' },
  { id: 'vector', label: '精绘五体形变' },
  { id: 'oracle', label: '商·甲骨文' },
  { id: 'bronze', label: '周·金文' },
  { id: 'seal', label: '秦·小篆' },
  { id: 'clerical', label: '汉·隶书' },
  { id: 'regular', label: '魏晋·楷书' },
];

export function CharacterAtlasModal({
  isOpen,
  atlas,
  currentChar,
  onClose,
  onSelectChar,
}: CharacterAtlasModalProps) {
  const [eraFilter, setEraFilter] = useState<EraFilter>('all');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    if (!atlas) return [];
    const kw = keyword.trim().toLowerCase();
    return atlas.items.filter((item) => {
      if (eraFilter === 'vector' && !item.hasVector) return false;
      if (eraFilter !== 'all' && eraFilter !== 'vector' && item.originEra !== eraFilter) {
        return false;
      }
      if (!kw) return true;
      return (
        item.char.includes(kw) ||
        item.pinyin.toLowerCase().includes(kw) ||
        item.radical.includes(kw) ||
        item.creationMethod.includes(kw)
      );
    });
  }, [atlas, eraFilter, keyword]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!isOpen) return null;

  const getFilterCount = (id: EraFilter): number => {
    if (!atlas) return 0;
    if (id === 'all') return atlas.totalCount;
    if (id === 'vector') return atlas.items.filter((i) => i.hasVector).length;
    return atlas.eraCounts[id] ?? 0;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1C18]/45 p-3 backdrop-blur-xs sm:p-5">
      <div className="museum-card xuan-paper-surface flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl shadow-2xl">
        {/* 顶部标题与搜索 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F1C18]/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#B83B2A]" />
            <div>
              <h2 className="font-serif-sc text-lg font-bold text-[#1F1C18]">
                中华三千五百常用字 · 朝代典藏阁
              </h2>
              <p className="text-[11px] text-[#8A8175]">
                收录《通用规范汉字表》一级 {atlas?.totalCount ?? 3500} 字，按真实最早见载朝代动态划分起点
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8175]" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(1);
                }}
                placeholder="搜汉字 / 拼音 / 部首…"
                className="w-44 rounded-full border border-[#1F1C18]/15 bg-[#FCF9F2] py-1.5 pr-3 pl-8 text-base text-[#1F1C18] focus:border-[#B83B2A] focus:outline-none sm:w-56 sm:text-xs"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1 text-[#8A8175] hover:bg-[#1F1C18]/8 hover:text-[#1F1C18]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 按起源朝代直接切换筛选栏 */}
        <div className="subtle-scroll flex items-center gap-1.5 overflow-x-auto border-b border-[#1F1C18]/8 bg-[#EFE8DA]/45 px-5 py-2.5">
          {ERA_FILTERS.map((f) => {
            const active = eraFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setEraFilter(f.id);
                  setPage(1);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs transition ${
                  active
                    ? 'bg-[#B83B2A] font-medium text-[#FCF9F2] shadow-xs'
                    : 'bg-[#FCF9F2] text-[#5C554C] hover:text-[#1F1C18]'
                }`}
              >
                {f.id === 'vector' && <Sparkles className="h-3 w-3" />}
                <span>{f.label}</span>
                <span className={`text-[10px] ${active ? 'text-[#FCF9F2]/80' : 'text-[#8A8175]'}`}>
                  {getFilterCount(f.id)}
                </span>
              </button>
            );
          })}
        </div>

        {/* 汉字网格 */}
        <div className="subtle-scroll flex-1 overflow-y-auto p-5">
          {!atlas ? (
            <div className="py-16 text-center text-sm text-[#8A8175]">正在载入三千五百字总目…</div>
          ) : pageItems.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#8A8175]">
              当前筛选下未找到匹配汉字，试试切换「全部常用字」或清空搜索词
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
              {pageItems.map((item) => {
                const isSelected = item.char === currentChar;
                return (
                  <button
                    key={item.char}
                    type="button"
                    onClick={() => {
                      onSelectChar(item.char);
                      onClose();
                    }}
                    className={`group relative flex flex-col items-center rounded-xl border py-2 px-1 transition ${
                      isSelected
                        ? 'border-[#B83B2A] bg-[#B83B2A] text-[#FCF9F2]'
                        : 'border-[#1F1C18]/8 bg-[#FCF9F2] text-[#1F1C18] hover:border-[#B83B2A]/45 hover:bg-[#FAF4E8]'
                    }`}
                    title={`${item.char} (${item.pinyin}) · 始见于${ERA_LABEL_MAP[item.originEra].shortLabel} · ${item.strokes}画`}
                  >
                    {item.hasVector && (
                      <span
                        className={`absolute top-1 right-1 h-1.5 w-1.5 rounded-full ${
                          isSelected ? 'bg-[#FCF9F2]' : 'bg-[#B83B2A]'
                        }`}
                        title="含精绘五体形变动画"
                      />
                    )}
                    <span className="font-serif-sc text-xl font-semibold leading-tight">
                      {item.char}
                    </span>
                    <span
                      className={`mt-0.5 text-[10px] ${
                        isSelected ? 'text-[#FCF9F2]/85' : 'text-[#8A8175]'
                      }`}
                    >
                      {item.pinyin}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 底部简洁分页 */}
        <div className="flex items-center justify-between border-t border-[#1F1C18]/10 px-5 py-3 text-xs text-[#5C554C]">
          <span>
            共匹配 <strong>{filtered.length}</strong> 字（红点标识含精绘五体形变动画）
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-0.5 rounded-full border border-[#1F1C18]/15 bg-[#FCF9F2] px-2.5 py-1 hover:border-[#B83B2A] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>上一页</span>
            </button>
            <span className="min-w-[68px] text-center">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-0.5 rounded-full border border-[#1F1C18]/15 bg-[#FCF9F2] px-2.5 py-1 hover:border-[#B83B2A] disabled:opacity-40"
            >
              <span>下一页</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
