import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { PlusCircle, Sparkles } from 'lucide-react';
import type { CharacterEntry, ScriptEraId } from '../types/hanzi';
import { compileMorphTimeline } from '../utils/morphEngine';
import { EraTimeline } from './EraTimeline';

interface TimeMachineStageProps {
  entry: CharacterEntry;
  aiEnabled: boolean;
  isEnrichingAi: boolean;
  onTriggerAiEnrich: () => void;
  onOpenStudioForChar: () => void;
}

const SPEEDS = [1, 2, 0.5];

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
  aiEnabled,
  isEnrichingAi,
  onTriggerAiEnrich,
  onOpenStudioForChar,
}: TimeMachineStageProps) {
  const [progress, setProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(0);

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const tweenTargetRef = useRef<number | null>(null);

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
    setProgress(0);
    tweenTargetRef.current = null;
    lastTimeRef.current = null;
    setIsPlaying(hasVectorMorph);
  }, [entry.char, hasVectorMorph]);

  useEffect(() => {
    if (!isPlaying && tweenTargetRef.current === null) {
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

      if (tweenTargetRef.current !== null) {
        const target = tweenTargetRef.current;
        setProgress((prev) => {
          const diff = target - prev;
          if (Math.abs(diff) < 0.004) {
            tweenTargetRef.current = null;
            return target;
          }
          return prev + diff * Math.min(1, dt * 8.5);
        });
      } else if (isPlaying) {
        setProgress((prev) => {
          const next = prev + dt * 0.13 * speed;
          if (next >= 1) {
            setIsPlaying(false);
            return 1;
          }
          return next;
        });
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, speed]);

  const frame = useMemo(() => {
    if (compiled) {
      return compiled.sample(progress);
    }
    const idx = Math.min(
      stages.length - 1,
      Math.max(0, Math.round(progress * Math.max(1, stages.length - 1)))
    );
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

  const handleTogglePlay = () => {
    tweenTargetRef.current = null;
    if (!isPlaying && progress >= 0.995) {
      setProgress(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const handleManualProgress = (next: number) => {
    setIsPlaying(false);
    tweenTargetRef.current = null;
    setProgress(next);
  };

  const handleJumpToEra = (eraIdx: number) => {
    setIsPlaying(false);
    const target = eraIdx / Math.max(1, stages.length - 1);
    tweenTargetRef.current = target;
    setProgress((p) => (Math.abs(p - target) < 0.001 ? target : p + (target > p ? 0.0005 : -0.0005)));
  };

  return (
    <section className="museum-card xuan-paper-surface flex h-full flex-col rounded-2xl p-5 sm:p-6">
      {/* 极简一行本义引言 */}
      <div className="mb-4 flex items-baseline gap-2.5">
        <span className="seal-stamp shrink-0 rounded px-1.5 py-0.5 font-serif-sc text-[11px] font-bold">
          {entry.creationMethod}
        </span>
        <p className="font-serif-sc text-sm text-[#3E3932] sm:text-[15px]">{entry.coreMeaning}</p>
      </div>

      {/* 纯净展陈画框 */}
      <div className="relative mb-5 flex min-h-[260px] flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#1F1C18]/8 bg-[#FAF6EE]/80 sm:min-h-[296px]">
        {frame.activeStage && (
          <EraBackdropPattern eraId={frame.activeStage.id} color={frame.blendedColor} />
        )}

        {/* 左上角年份 */}
        <span className="font-serif-sc absolute top-3.5 left-4 z-10 text-xs tracking-wider text-[#8A8175]">
          {frame.timelineYear}
        </span>

        {/* 右上角竖排朱砂印 */}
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
          <div className="relative z-10 flex flex-col items-center justify-center px-6 py-8 text-center">
            <motion.div
              key={`${entry.char}-${frame.activeIndex}`}
              initial={{ opacity: 0.4, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
              className="font-calligraphy select-none text-[132px] leading-none sm:text-[152px]"
              style={{ color: frame.blendedColor }}
            >
              {entry.char}
            </motion.div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onTriggerAiEnrich}
                disabled={isEnrichingAi}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#3A6B5C] px-3.5 py-1.5 text-xs font-medium text-[#FCF9F2] transition hover:bg-[#2A5245] disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {isEnrichingAi
                    ? 'AI 解析中…'
                    : aiEnabled
                      ? 'AI 生成字源典故'
                      : '配置 AI 解析典故'}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenStudioForChar}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1F1C18]/15 bg-[#FCF9F2] px-3.5 py-1.5 text-xs text-[#5C554C] transition hover:border-[#B83B2A] hover:text-[#B83B2A]"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>字库工坊补充五体</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 合并后的精简时间轴与五体刻度 */}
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
          onTogglePlay={handleTogglePlay}
          onCycleSpeed={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}
        />
      )}
    </section>
  );
}
