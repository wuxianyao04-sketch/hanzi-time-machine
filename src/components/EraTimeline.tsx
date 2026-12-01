import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { ScriptStage } from '../types/hanzi';

interface EraTimelineProps {
  stages: ScriptStage[];
  hasVectorMorph: boolean;
  progress: number;
  activeIndex: number;
  isPlaying: boolean;
  speed: number;
  onProgressChange: (nextProgress: number) => void;
  onJumpToEra: (eraIndex: number) => void;
  onPrevEra: () => void;
  onNextEra: () => void;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
}

const GRID_COLS_MAP: Record<number, string> = {
  1: 'grid-cols-1 max-w-[140px] mx-auto',
  2: 'grid-cols-2 max-w-xs mx-auto',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

export function EraTimeline({
  stages,
  hasVectorMorph,
  progress,
  activeIndex,
  isPlaying,
  speed,
  onProgressChange,
  onJumpToEra,
  onPrevEra,
  onNextEra,
  onTogglePlay,
  onCycleSpeed,
}: EraTimelineProps) {
  const sliderVal = Math.round(progress * 1000);
  const currentStage = stages[activeIndex] ?? stages[0];
  const hasMultipleEras = stages.length > 1;
  const gridCls = GRID_COLS_MAP[stages.length] ?? 'grid-cols-5';

  return (
    <div className="space-y-3.5">
      {/* 仅当存在 2 个及以上朝代时显示演变控制条（移动端隐藏重复的左右箭头给滑块留足空间，画布两侧已有左右箭头） */}
      {hasMultipleEras && (
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onPrevEra}
            disabled={activeIndex <= 0}
            aria-label="上一个朝代"
            title="切换至上一朝代 (←)"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#1F1C18]/12 bg-[#FCF9F2] text-[#5C554C] transition hover:border-[#B83B2A]/45 hover:text-[#B83B2A] disabled:opacity-30 sm:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? '暂停演变' : '播放演变'}
            title={isPlaying ? '暂停' : progress >= 0.995 ? '重播演变' : '自动演示演变'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#B83B2A] text-[#FCF9F2] shadow-xs transition hover:bg-[#8E2417] active:scale-95"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
            )}
          </button>

          <div className="min-w-0 flex-1 px-1">
            <input
              type="range"
              min={0}
              max={1000}
              value={sliderVal}
              onChange={(e) => onProgressChange(Number(e.target.value) / 1000)}
              aria-label="汉字朝代演变时间轴"
              className="era-slider"
            />
          </div>

          <button
            type="button"
            onClick={onCycleSpeed}
            title="点击切换播放速度"
            className="w-10 shrink-0 rounded-full border border-[#1F1C18]/12 bg-[#FCF9F2] py-1 text-center text-[11px] font-medium text-[#5C554C] transition hover:border-[#B83B2A]/40 hover:text-[#B83B2A]"
          >
            {speed}x
          </button>

          <button
            type="button"
            onClick={onNextEra}
            disabled={activeIndex >= stages.length - 1}
            aria-label="下一个朝代"
            title="切换至下一朝代 (→)"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#1F1C18]/12 bg-[#FCF9F2] text-[#5C554C] transition hover:border-[#B83B2A]/45 hover:text-[#B83B2A] disabled:opacity-30 sm:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 动态朝代切换按钮栏（自动适配 1~5 个真实存在的朝代，点击直接切换显示） */}
      <div className={`grid gap-1.5 ${gridCls}`}>
        {stages.map((stage, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => onJumpToEra(idx)}
              className={`group flex flex-col items-center rounded-xl border py-2 px-1 text-center transition ${
                isActive
                  ? 'border-[#B83B2A]/35 bg-[#B83B2A]/7 text-[#B83B2A]'
                  : 'border-transparent text-[#5C554C] hover:border-[#1F1C18]/10 hover:bg-[#1F1C18]/4 hover:text-[#1F1C18]'
              }`}
            >
              {hasVectorMorph && stage.svgPaths.length > 0 ? (
                <svg viewBox="0 0 200 200" className="mb-1 h-9 w-9 sm:h-11 sm:w-11">
                  <g fill={isActive ? '#B83B2A' : stage.accentColor} opacity={isActive ? 1 : 0.72}>
                    {stage.svgPaths.map((d, i) => (
                      <path key={i} d={d} />
                    ))}
                  </g>
                </svg>
              ) : (
                <span
                  className="mb-1.5 h-2 w-2 rounded-full transition-transform group-hover:scale-125"
                  style={{ backgroundColor: isActive ? '#B83B2A' : stage.accentColor }}
                />
              )}

              <span className="font-serif-sc text-xs font-semibold sm:text-[13px]">
                {stage.name}
              </span>
              <span className="mt-0.5 hidden text-[10px] text-[#8A8175] sm:block">
                {stage.dynasty}
              </span>
              <span
                className={`mt-1.5 h-0.5 w-5 rounded-full transition-opacity ${
                  isActive ? 'bg-[#B83B2A] opacity-100' : 'opacity-0'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* 极简一行朝代批注 */}
      {currentStage && (
        <div className="border-t border-[#1F1C18]/8 pt-3">
          <div className="mb-1 flex items-center gap-2 text-xs text-[#8A8175]">
            <span className="font-serif-sc font-semibold text-[#1F1C18]">
              {currentStage.name}
            </span>
            <span>·</span>
            <span>{currentStage.dynasty}</span>
            <span>·</span>
            <span>{currentStage.medium}</span>
          </div>
          <p className="text-sm leading-relaxed text-[#464038]">{currentStage.evolutionNote}</p>
        </div>
      )}
    </div>
  );
}
