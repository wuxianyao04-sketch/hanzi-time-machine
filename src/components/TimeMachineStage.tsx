import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, PlusCircle, Sparkles } from 'lucide-react';
import { ERA_LABEL_MAP, type CharacterEntry, type ScriptEraId } from '../types/hanzi';
import { compileMorphTimeline } from '../utils/morphEngine';
import { EraTimeline } from './EraTimeline';

interface TimeMachineStageProps {
  entry: CharacterEntry;
  autoPlayReady?: boolean;
  aiEnabled: boolean;
  isEnrichingAi: boolean;
  onTriggerAiEnrich: () => void;
  onOpenStudioForChar: () => void;
}

const SPEEDS = [1, 2, 0.5];

const NON_VECTOR_ERA_STYLE: Record<
  ScriptEraId,
  { fontClass: string; letterStyle: string; caption: string }
> = {
  oracle: {
    fontClass: 'font-serif-sc',
    letterStyle: 'scale-y-108 tracking-tight',
    caption: '商代甲骨卜辞已见此字（可点击字库工坊补充精绘 SVG）',
  },
  bronze: {
    fontClass: 'font-serif-sc font-black',
    letterStyle: 'scale-x-105',
    caption: '西周至春秋青铜铭文时期字形风貌',
  },
  seal: {
    fontClass: 'font-serif-sc font-medium',
    letterStyle: 'scale-y-112 scale-x-92',
    caption: '秦代小篆修长匀称风貌（《说文解字》收载）',
  },
  clerical: {
    fontClass: 'font-serif-sc font-bold',
    letterStyle: 'scale-x-112 scale-y-90',
    caption: '两汉隶书宽博扁方风貌',
  },
  regular: {
    fontClass: 'font-calligraphy',
    letterStyle: '',
    caption: '魏晋至今现代规范楷书',
  },
};

function EraBackdropPattern({ eraId, color }: { eraId: ScriptEraId; color: string }) {
  if (eraId === 'oracle') {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.1]" viewBox="0 0 400 320">
        <path
          d="M40 30 L95 95 L80 180 M95 95 L155 110 M340 40 L290 120 L325 220 M290 120 L240 135"
          fill="none"
          stroke={color}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (eraId === 'bronze') {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.11]" viewBox="0 0 400 320">
        <rect x="24" y="24" width="352" height="272" fill="none" stroke={color} strokeWidth="1.4" />
        <path d="M24 52 H52 V24 M348 24 V52 H376 M24 268 H52 V296 M348 296 V268 H376" fill="none" stroke={color} strokeWidth="1.4" />
      </svg>
    );
  }
  if (eraId === 'seal') {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.09]" viewBox="0 0 400 320">
        {[65, 132, 200, 268, 335].map((x) => (
          <line key={x} x1={x} y1="20" x2={x} y2="300" stroke={color} strokeWidth="1" />
        ))}
      </svg>
    );
  }
  if (eraId === 'clerical') {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.1]" viewBox="0 0 400 320">
        <rect x="30" y="30" width="340" height="260" fill="none" stroke={color} strokeWidth="1.4" />
        <line x1="200" y1="30" x2="200" y2="290" stroke={color} strokeWidth="0.7" strokeDasharray="3 5" />
        <line x1="30" y1="160" x2="370" y2="160" stroke={color} strokeWidth="0.7" strokeDasharray="3 5" />
      </svg>
    );
  }
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]" viewBox="0 0 400 320">
      <rect x="76" y="34" width="248" height="248" fill="none" stroke="#B83B2A" strokeWidth="1" />
      <line x1="200" y1="34" x2="200" y2="282" stroke="#B83B2A" strokeWidth="0.7" strokeDasharray="4 4" />
      <line x1="76" y1="158" x2="324" y2="158" stroke="#B83B2A" strokeWidth="0.7" strokeDasharray="4 4" />
      <line x1="76" y1="34" x2="324" y2="282" stroke="#B83B2A" strokeWidth="0.5" strokeDasharray="4 6" />
      <line x1="324" y1="34" x2="76" y2="282" stroke="#B83B2A" strokeWidth="0.5" strokeDasharray="4 6" />
    </svg>
  );
}

export function TimeMachineStage({
  entry,
  autoPlayReady = true,
  aiEnabled,
  isEnrichingAi,
  onTriggerAiEnrich,
  onOpenStudioForChar,
}: TimeMachineStageProps) {
  const [progress, setProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [tweenTarget, setTweenTarget] = useState<number | null>(null);
  const [speedIdx, setSpeedIdx] = useState(0);

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const progressRef = useRef(0);

  const updateProgress = useCallback((next: number) => {
    progressRef.current = next;
    setProgress(next);
  }, []);

  const speed = SPEEDS[speedIdx];
  const stages = entry.stages ?? [];
  const hasVectorMorph = useMemo(
    () => stages.length >= 2 && stages.every((s) => s.svgPaths && s.svgPaths.length > 0),
    [stages]
  );

  const compiled = useMemo(
    () => (hasVectorMorph ? compileMorphTimeline(stages) : null),
    [hasVectorMorph, stages]
  );

  useEffect(() => {
    updateProgress(0);
    setTweenTarget(null);
    lastTimeRef.current = null;
    setIsPlaying(hasVectorMorph && autoPlayReady);
  }, [entry.char, hasVectorMorph, autoPlayReady, updateProgress]);

  useEffect(() => {
    if (!isPlaying && tweenTarget === null) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTimeRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = now;
      }
      const dt = Math.min((now - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = now;

      if (tweenTarget !== null) {
        const diff = tweenTarget - progressRef.current;
        if (Math.abs(diff) < 0.004) {
          updateProgress(tweenTarget);
          setTweenTarget(null);
          return;
        }
        updateProgress(progressRef.current + diff * Math.min(1, dt * 10));
      } else if (isPlaying) {
        const next = progressRef.current + dt * 0.14 * speed;
        if (next >= 1) {
          updateProgress(1);
          setIsPlaying(false);
          return;
        }
        updateProgress(next);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, speed, tweenTarget, updateProgress]);

  const frame = useMemo(() => {
    if (compiled) {
      return compiled.sample(progress);
    }
    const maxIdx = Math.max(0, stages.length - 1);
    const idx = maxIdx === 0 ? 0 : Math.min(maxIdx, Math.max(0, Math.round(progress * maxIdx)));
    const activeStage = stages[idx];
    return {
      paths: [] as string[],
      activeIndex: idx,
      fromIndex: idx,
      toIndex: idx,
      localT: 0,
      activeStage,
      fromStage: activeStage,
      toStage: activeStage,
      blendedColor: activeStage?.accentColor ?? '#1F1C18',
      timelineYear: activeStage?.yearLabel ?? '公元220年+',
    };
  }, [compiled, progress, stages]);

  const handleJumpToEra = useCallback(
    (eraIdx: number) => {
      if (stages.length <= 1) return;
      const clampedIdx = Math.max(0, Math.min(stages.length - 1, eraIdx));
      setIsPlaying(false);
      const target = clampedIdx / (stages.length - 1);
      if (hasVectorMorph) {
        setTweenTarget(target);
      } else {
        setTweenTarget(null);
        updateProgress(target);
      }
    },
    [stages.length, hasVectorMorph, updateProgress]
  );

  const targetBaseIndex =
    tweenTarget !== null && stages.length > 1
      ? Math.round(tweenTarget * (stages.length - 1))
      : frame.activeIndex;

  const handlePrevEra = useCallback(() => {
    handleJumpToEra(targetBaseIndex - 1);
  }, [targetBaseIndex, handleJumpToEra]);

  const handleNextEra = useCallback(() => {
    handleJumpToEra(targetBaseIndex + 1);
  }, [targetBaseIndex, handleJumpToEra]);

  // 支持键盘左右箭头直接切换朝代（不拦截输入框打字）
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        handlePrevEra();
      } else if (e.key === 'ArrowRight') {
        handleNextEra();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrevEra, handleNextEra]);

  const handleTogglePlay = () => {
    setTweenTarget(null);
    if (!isPlaying && progressRef.current >= 0.995) {
      updateProgress(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const handleManualProgress = (next: number) => {
    setIsPlaying(false);
    setTweenTarget(null);
    updateProgress(next);
  };

  const originEraId: ScriptEraId = entry.originEra ?? stages[0]?.id ?? 'oracle';
  const originInfo = ERA_LABEL_MAP[originEraId];
  const nonVecStyle = frame.activeStage
    ? NON_VECTOR_ERA_STYLE[frame.activeStage.id]
    : NON_VECTOR_ERA_STYLE.regular;

  return (
    <section className="museum-card xuan-paper-surface flex h-full min-w-0 flex-col rounded-2xl p-4 sm:p-6">
      {/* 极简本义引言 + 动态起源朝代标识（移动端优雅换行，不向右溢出） */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 sm:mb-4 sm:flex-nowrap sm:items-baseline">
        <div className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="seal-stamp shrink-0 rounded px-1.5 py-0.5 font-serif-sc text-[11px] font-bold">
            {entry.creationMethod}
          </span>
          <p
            className="font-serif-sc line-clamp-2 text-sm leading-snug text-[#3E3932] sm:truncate sm:text-[15px]"
            title={entry.coreMeaning}
          >
            {entry.coreMeaning}
          </p>
        </div>

        <span
          className="shrink-0 rounded-full bg-[#EFE8DA] px-2.5 py-0.5 text-[11px] text-[#6B6358]"
          title={`动态朝代起点：最早见载于${originInfo.dynasty}${originInfo.name}`}
        >
          始见于{originInfo.shortLabel}
        </span>
      </div>

      {/* 纯净展陈画框（内嵌左右快速切朝代箭头） */}
      <div className="group relative mb-4 flex min-h-[240px] flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#1F1C18]/8 bg-[#FAF6EE]/80 sm:mb-5 sm:min-h-[296px]">
        {frame.activeStage && (
          <EraBackdropPattern eraId={frame.activeStage.id} color={frame.blendedColor} />
        )}

        {/* 左上角动态年份 */}
        <span className="font-serif-sc absolute top-3.5 left-4 z-10 text-xs tracking-wider text-[#8A8175]">
          {frame.timelineYear}
        </span>

        {/* 右上角竖排朱砂朝代印 */}
        {frame.activeStage && (
          <motion.div
            key={frame.activeStage.id}
            initial={{ opacity: 0.45, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
            className="seal-stamp writing-vertical absolute top-3.5 right-4 z-10 rounded px-1 py-1.5 font-serif-sc text-[11px] font-bold tracking-widest"
          >
            {frame.activeStage.name}
          </motion.div>
        )}

        {/* 画布两侧直切朝代箭头（不用拖滑块也能一键切换） */}
        {stages.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrevEra}
              disabled={frame.activeIndex <= 0}
              aria-label="切至上一朝代"
              className="absolute top-1/2 left-2.5 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#1F1C18]/10 bg-[#FCF9F2]/85 text-[#5C554C] opacity-70 transition hover:border-[#B83B2A]/45 hover:text-[#B83B2A] hover:opacity-100 disabled:pointer-events-none disabled:opacity-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNextEra}
              disabled={frame.activeIndex >= stages.length - 1}
              aria-label="切至下一朝代"
              className="absolute top-1/2 right-2.5 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#1F1C18]/10 bg-[#FCF9F2]/85 text-[#5C554C] opacity-70 transition hover:border-[#B83B2A]/45 hover:text-[#B83B2A] hover:opacity-100 disabled:pointer-events-none disabled:opacity-0"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {hasVectorMorph ? (
          <svg
            viewBox="0 0 200 200"
            className="relative z-10 h-56 w-56 drop-shadow-[0_6px_16px_rgba(31,28,24,0.12)] sm:h-64 sm:w-64"
            role="img"
            aria-label={`汉字「${entry.char}」${frame.activeStage?.name ?? ''}演变动画`}
          >
            <g fill={frame.blendedColor}>
              {frame.paths.map((d, i) => (
                <path key={i} d={d} />
              ))}
            </g>
          </svg>
        ) : (
          <div className="relative z-10 flex flex-col items-center justify-center px-10 py-6 text-center">
            <motion.div
              key={`${entry.char}-${frame.activeIndex}`}
              initial={{ opacity: 0.3, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.28 }}
              className={`select-none text-[128px] leading-none sm:text-[148px] ${nonVecStyle.fontClass} ${nonVecStyle.letterStyle}`}
              style={{ color: frame.blendedColor }}
            >
              {entry.char}
            </motion.div>
            <p className="mt-3 text-[11px] text-[#8A8175]">{nonVecStyle.caption}</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onTriggerAiEnrich}
                disabled={isEnrichingAi}
                className="inline-flex items-center gap-1 rounded-full bg-[#3A6B5C] px-3 py-1 text-[11px] font-medium text-[#FCF9F2] transition hover:bg-[#2A5245] disabled:opacity-60"
              >
                <Sparkles className="h-3 w-3" />
                <span>{isEnrichingAi ? 'AI 考据中…' : aiEnabled ? 'AI 深化典故' : 'AI 深化'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenStudioForChar}
                className="inline-flex items-center gap-1 rounded-full border border-[#1F1C18]/14 bg-[#FCF9F2] px-3 py-1 text-[11px] text-[#5C554C] transition hover:border-[#B83B2A] hover:text-[#B83B2A]"
              >
                <PlusCircle className="h-3 w-3" />
                <span>补充矢量形变</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 动态朝代切换与时间轴 */}
      {stages.length > 0 && (
        <EraTimeline
          stages={stages}
          hasVectorMorph={hasVectorMorph}
          progress={progress}
          activeIndex={frame.activeIndex}
          isPlaying={isPlaying}
          speed={speed}
          onProgressChange={handleManualProgress}
          onJumpToEra={handleJumpToEra}
          onPrevEra={handlePrevEra}
          onNextEra={handleNextEra}
          onTogglePlay={handleTogglePlay}
          onCycleSpeed={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
        />
      )}
    </section>
  );
}
