import { Pause, Play, RotateCcw } from 'lucide-react';
import type { ScriptStage } from '../types/hanzi';

interface EraTimelineProps {
  stages: ScriptStage[];
  progress: number;
  activeIndex: number;
  isPlaying: boolean;
  speed: number;
  onProgressChange: (nextProgress: number) => void;
  onJumpToEra: (eraIndex: number) => void;
  onTogglePlay: () => void;
  onReset: () => void;
  onSpeedChange: (speed: number) => void;
}

const SPEEDS = [0.5, 1, 2];

export function EraTimeline({
  stages,
  progress,
  activeIndex,
  isPlaying,
  speed,
  onProgressChange,
  onJumpToEra,
  onTogglePlay,
  onReset,
  onSpeedChange,
}: EraTimelineProps) {
  const sliderVal = Math.round(progress * 1000);
  const currentStage = stages[activeIndex] ?? stages[0];

  return (
    <div className="space-y-4">
      {/* 播放控制与速度切换 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-2 rounded-full bg-[#B83B2A] px-4 py-2 text-sm font-medium text-[#FCF9F2] shadow-sm transition hover:bg-[#8E2417] active:scale-95"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            <span>{isPlaying ? '暂停穿梭' : progress >= 0.995 ? '重播演变' : '时空穿梭'}</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#1F1C18]/15 bg-[#FCF9F2] px-3 py-2 text-xs font-medium text-[#5C554C] transition hover:border-[#1F1C18]/35 hover:text-[#1F1C18]"
            title="回到甲骨文起点"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>重置</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-[#1F1C18]/10 bg-[#EFE8DA]/70 p-1">
          <span className="px-2 text-[11px] text-[#5C554C]">流速</span>
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSpeedChange(s)}
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
                speed === s
                  ? 'bg-[#1F1C18] text-[#FCF9F2]'
                  : 'text-[#5C554C] hover:text-[#1F1C18]'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {/* 交互式连续时间滑块 */}
      <div className="px-1 pt-1">
        <input
          type="range"
          min={0}
          max={1000}
          value={sliderVal}
          onChange={(e) => onProgressChange(Number(e.target.value) / 1000)}
          aria-label="三千年汉字演变时间轴"
          className="era-slider"
        />

        {/* 五朝篆刻刻度节点 */}
        <div className="mt-3 grid grid-cols-5 gap-1">
          {stages.map((stage, idx) => {
            const isActive = idx === activeIndex;
            const isPassed = progress >= idx / Math.max(1, stages.length - 1) - 0.02;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => onJumpToEra(idx)}
                className={`group flex flex-col items-center rounded-xl border px-1.5 py-2 text-center transition ${
                  isActive
                    ? 'border-[#B83B2A]/60 bg-[#B83B2A]/8 shadow-xs'
                    : 'border-transparent hover:border-[#1F1C18]/12 hover:bg-[#EFE8DA]/60'
                }`}
              >
                <span
                  className="mb-1 h-2 w-2 rounded-full transition-transform group-hover:scale-125"
                  style={{
                    backgroundColor: isActive
                      ? '#B83B2A'
                      : isPassed
                        ? stage.accentColor
                        : 'rgba(31,28,24,0.2)',
                  }}
                />
                <span
                  className={`font-serif-sc text-xs font-bold sm:text-sm ${
                    isActive ? 'text-[#B83B2A]' : 'text-[#1F1C18]'
                  }`}
                >
                  {stage.name}
                </span>
                <span className="mt-0.5 hidden text-[10px] text-[#8A8175] sm:block">
                  {stage.dynasty}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 当前朝代载体与演变要点批注 */}
      {currentStage && (
        <div className="rounded-xl border border-[#1F1C18]/10 bg-[#EFE8DA]/55 p-3.5">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
            <span
              className="rounded px-2 py-0.5 font-serif-sc font-semibold text-[#FCF9F2]"
              style={{ backgroundColor: currentStage.accentColor }}
            >
              {currentStage.name} · {currentStage.dynasty}
            </span>
            <span className="rounded border border-[#1F1C18]/12 bg-[#FCF9F2] px-2 py-0.5 text-[#5C554C]">
              载体：{currentStage.medium}
            </span>
            <span className="text-[#8A8175]">{currentStage.yearLabel}</span>
          </div>
          <p className="text-sm leading-relaxed text-[#35302A]">
            {currentStage.evolutionNote}
          </p>
        </div>
      )}
    </div>
  );
}
