import { Pause, Play } from 'lucide-react';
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
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
}

export function EraTimeline({
  stages,
  hasVectorMorph,
  progress,
  activeIndex,
  isPlaying,
  speed,
  onProgressChange,
  onJumpToEra,
  onTogglePlay,
  onCycleSpeed,
}: EraTimelineProps) {
  const sliderVal = Math.round(progress * 1000);
  const currentStage = stages[activeIndex] ?? stages[0];

  return (
    <div className="space-y-4">
      {/* 单行极简时间轴控制条：播放键 + 滑块 + 流速循环按钮 */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? '暂停演变' : '播放演变'}
          title={isPlaying ? '暂停' : progress >= 0.995 ? '重播演变' : '播放五体演变'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#B83B2A] text-[#FCF9F2] shadow-xs transition hover:bg-[#8E2417] active:scale-95"
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          )}
        </button>

        <div className="flex-1 px-0.5">
          <input
            type="range"
            min={0}
            max={1000}
            value={sliderVal}
            onChange={(e) => onProgressChange(Number(e.target.value) / 1000)}
            aria-label="三千年汉字演变时间轴"
            className="era-slider"
          />
        </div>

        <button
          type="button"
          onClick={onCycleSpeed}
          title="点击切换播放速度"
          className="w-11 shrink-0 rounded-full border border-[#1F1C18]/12 bg-[#FCF9F2] py-1 text-center text-xs font-medium text-[#5C554C] transition hover:border-[#B83B2A]/40 hover:text-[#B83B2A]"
        >
          {speed}x
        </button>
      </div>

      {/* 合二为一的五体缩略 + 朝代节点选择器 */}
      <div className="grid grid-cols-5 gap-1.5">
        {stages.map((stage, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => onJumpToEra(idx)}
              className={`group flex flex-col items-center rounded-xl py-2 px-1 text-center transition ${
                isActive
                  ? 'bg-[#B83B2A]/7 text-[#B83B2A]'
                  : 'text-[#5C554C] hover:bg-[#1F1C18]/4 hover:text-[#1F1C18]'
              }`}
            >
              {hasVectorMorph && stage.svgPaths.length > 0 ? (
                <svg viewBox="0 0 200 200" className="mb-1 h-10 w-10 sm:h-12 sm:w-12">
                  <g fill={isActive ? '#B83B2A' : stage.accentColor} opacity={isActive ? 1 : 0.72}>
                    {stage.svgPaths.map((d, i) => (
                      <path key={i} d={d} />
                    ))}
                  </g>
                </svg>
              ) : (
                <span
                  className="mb-1.5 h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: isActive ? '#B83B2A' : 'rgba(31,28,24,0.22)' }}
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
