import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Layers, PlusCircle, Sparkles } from 'lucide-react';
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

function EraBackdropPattern({ eraId, color }: { eraId: ScriptEraId; color: string }) {
  if (eraId === 'oracle') {
    // 龟甲卜兆裂纹暗纹
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]" viewBox="0 0 400 320">
        <path
          d="M40 30 L95 95 L80 180 M95 95 L155 110 M340 40 L290 120 L325 220 M290 120 L240 135 M55 275 L125 235 L180 285"
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <rect x="18" y="18" width="364" height="284" rx="14" fill="none" stroke={color} strokeWidth="1" strokeDasharray="4 6" />
      </svg>
    );
  }
  if (eraId === 'bronze') {
    // 青铜器云雷回纹边角
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.15]" viewBox="0 0 400 320">
        <rect x="20" y="20" width="360" height="280" fill="none" stroke={color} strokeWidth="2" />
        <rect x="28" y="28" width="344" height="264" fill="none" stroke={color} strokeWidth="1" />
        <path d="M28 56 H56 V28 M344 28 V56 H372 M28 264 H56 V292 M344 292 V264 H372" fill="none" stroke={color} strokeWidth="1.8" />
      </svg>
    );
  }
  if (eraId === 'seal') {
    // 秦简竹牍竖栏线
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12]" viewBox="0 0 400 320">
        {[50, 100, 150, 200, 250, 300, 350].map((x) => (
          <line key={x} x1={x} y1="16" x2={x} y2="304" stroke={color} strokeWidth="1" />
        ))}
        <line x1="20" y1="48" x2="380" y2="48" stroke={color} strokeWidth="1.5" strokeDasharray="6 4" />
        <line x1="20" y1="272" x2="380" y2="272" stroke={color} strokeWidth="1.5" strokeDasharray="6 4" />
      </svg>
    );
  }
  if (eraId === 'clerical') {
    // 汉碑石刻界格
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]" viewBox="0 0 400 320">
        <rect x="24" y="24" width="352" height="272" fill="none" stroke={color} strokeWidth="2" />
        <line x1="200" y1="24" x2="200" y2="296" stroke={color} strokeWidth="0.8" strokeDasharray="3 5" />
        <line x1="24" y1="160" x2="376" y2="160" stroke={color} strokeWidth="0.8" strokeDasharray="3 5" />
      </svg>
    );
  }
  // 宣纸朱丝米字格
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.22]" viewBox="0 0 400 320">
      <rect x="70" y="30" width="260" height="260" fill="none" stroke="#B83B2A" strokeWidth="1.2" />
      <line x1="200" y1="30" x2="200" y2="290" stroke="#B83B2A" strokeWidth="0.8" strokeDasharray="4 4" />
      <line x1="70" y1="160" x2="330" y2="160" stroke="#B83B2A" strokeWidth="0.8" strokeDasharray="4 4" />
      <line x1="70" y1="30" x2="330" y2="290" stroke="#B83B2A" strokeWidth="0.6" strokeDasharray="4 6" />
      <line x1="330" y1="30" x2="70" y2="290" stroke="#B83B2A" strokeWidth="0.6" strokeDasharray="4 6" />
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
  const [speed, setSpeed] = useState(1);
  const [showCompareRow, setShowCompareRow] = useState(true);

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const tweenTargetRef = useRef<number | null>(null);

  const stages = entry.stages ?? [];
  const hasVectorMorph = useMemo(
    () => stages.length >= 2 && stages.every((s) => s.svgPaths && s.svgPaths.length > 0),
    [stages]
  );

  const compiled = useMemo(
    () => (hasVectorMorph ? compileMorphTimeline(stages) : null),
    [hasVectorMorph, stages]
  );

  // 切换汉字时：若有五体矢量，自动从甲骨文开始舒缓演绎一遍
  useEffect(() => {
    setProgress(0);
    tweenTargetRef.current = null;
    lastTimeRef.current = null;
    setIsPlaying(hasVectorMorph);
  }, [entry.char, hasVectorMorph]);

  // 60fps 时空穿梭播放与节点缓动跳转循环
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
    // 触发动画循环
    setProgress((p) => (Math.abs(p - target) < 0.001 ? target : p + (target > p ? 0.0005 : -0.0005)));
  };

  const handleReset = () => {
    setIsPlaying(false);
    tweenTargetRef.current = 0;
    setProgress((p) => (p === 0 ? 0 : p - 0.0005));
  };

  const sourceBadge =
    entry.source === 'curated'
      ? { text: 'L1 典藏五体矢量', cls: 'bg-[#9A7B4F]/15 text-[#7A5E35] border-[#9A7B4F]/30' }
      : entry.source === 'studio'
        ? { text: '字库工坊自定义', cls: 'bg-[#3A6B5C]/15 text-[#2A5245] border-[#3A6B5C]/30' }
        : entry.source === 'ai'
          ? { text: 'L3 AI 实时解析', cls: 'bg-[#3A6B5C]/15 text-[#2A5245] border-[#3A6B5C]/30' }
          : { text: 'L2 全字库引擎', cls: 'bg-[#475B63]/15 text-[#37484F] border-[#475B63]/30' };

  return (
    <section className="museum-card xuan-paper-surface relative overflow-hidden rounded-2xl p-5 sm:p-6">
      {/* 顶部标题与元信息 */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="seal-stamp rounded px-2 py-0.5 font-serif-sc text-xs font-bold">
              {entry.creationMethod}字
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${sourceBadge.cls}`}>
              {sourceBadge.text}
            </span>
            <span className="text-xs text-[#8A8175]">{entry.category}</span>
          </div>
          <p className="mt-2 font-serif-sc text-sm text-[#3E3932] sm:text-base">
            <span className="font-semibold text-[#1F1C18]">本义：</span>
            {entry.coreMeaning}
          </p>
        </div>

        {hasVectorMorph && (
          <button
            type="button"
            onClick={() => setShowCompareRow((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#1F1C18]/12 bg-[#FCF9F2] px-3 py-1 text-xs text-[#5C554C] transition hover:border-[#B83B2A]/35 hover:text-[#B83B2A]"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{showCompareRow ? '收起五体对照' : '展开五体对照'}</span>
          </button>
        )}
      </div>

      {/* 中央博物馆展陈式动态形变画框 */}
      <div
        className="relative mb-5 flex min-h-[300px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#1F1C18]/12 sm:min-h-[340px]"
        style={{
          background: `radial-gradient(circle at 50% 45%, rgba(252,249,242,0.96) 0%, rgba(239,232,218,0.65) 100%)`,
        }}
      >
        {frame.activeStage && (
          <EraBackdropPattern eraId={frame.activeStage.id} color={frame.blendedColor} />
        )}

        {/* 左上角动态年份标尺 */}
        <div className="absolute top-3.5 left-4 z-10 flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full shadow-xs"
            style={{ backgroundColor: frame.blendedColor }}
          />
          <span className="font-serif-sc text-xs font-semibold tracking-wider text-[#5C554C]">
            {frame.timelineYear}
          </span>
        </div>

        {/* 右上角竖排朱砂朝代印章 */}
        {frame.activeStage && (
          <motion.div
            key={frame.activeStage.id}
            initial={{ opacity: 0.4, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.22 }}
            className="seal-stamp writing-vertical absolute top-3.5 right-4 z-10 rounded px-1.5 py-2 font-serif-sc text-xs font-bold tracking-widest"
          >
            {frame.activeStage.name}
          </motion.div>
        )}

        {/* 核心字形渲染区 */}
        {hasVectorMorph ? (
          <div className="relative z-10 flex flex-col items-center justify-center py-4">
            <svg
              viewBox="0 0 200 200"
              className="h-56 w-56 drop-shadow-[0_6px_14px_rgba(31,28,24,0.14)] sm:h-64 sm:w-64"
              role="img"
              aria-label={`汉字「${entry.char}」${frame.activeStage?.name ?? ''}演变动画`}
            >
              <g fill={frame.blendedColor}>
                {frame.paths.map((d, i) => (
                  <path key={i} d={d} />
                ))}
              </g>
            </svg>
            <div className="mt-1 flex items-center gap-2 text-[11px] tracking-widest text-[#8A8175]">
              <span>进度 {Math.round(progress * 100)}%</span>
              <span>·</span>
              <span>拖动下方滑块定格任意过渡瞬间</span>
            </div>
          </div>
        ) : (
          /* L2/L3 非精选字优雅降级舞台 */
          <div className="relative z-10 flex flex-col items-center justify-center px-6 py-8 text-center">
            <motion.div
              key={`${entry.char}-${frame.activeIndex}`}
              initial={{ opacity: 0.35, scale: 0.94, filter: 'blur(3px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              transition={{ duration: 0.35 }}
              className="font-calligraphy select-none text-[138px] leading-none drop-shadow-[0_6px_14px_rgba(31,28,24,0.12)] sm:text-[156px]"
              style={{ color: frame.blendedColor }}
            >
              {entry.char}
            </motion.div>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-[#5C554C]">
              该字已接入 9,500+ 汉字标准笔顺与描红引擎（见右侧）。暂未内置五体精绘 SVG 路径，您可随时通过 AI 补全深度典故或在「字库工坊」扩展五体矢量：
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onTriggerAiEnrich}
                disabled={isEnrichingAi}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#3A6B5C] px-3.5 py-1.5 text-xs font-medium text-[#FCF9F2] transition hover:bg-[#2A5245] disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {isEnrichingAi
                    ? 'AI 考据生成中…'
                    : aiEnabled
                      ? 'AI 一键解析字源典故'
                      : '配置 AI 解锁深度典故'}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenStudioForChar}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1F1C18]/20 bg-[#FCF9F2] px-3.5 py-1.5 text-xs font-medium text-[#1F1C18] transition hover:border-[#B83B2A] hover:text-[#B83B2A]"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>在字库工坊绘制五体</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 五体并置缩略对照条 */}
      {hasVectorMorph && showCompareRow && (
        <div className="mb-5 grid grid-cols-5 gap-2">
          {stages.map((st, idx) => {
            const isSelected = idx === frame.activeIndex;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => handleJumpToEra(idx)}
                className={`flex flex-col items-center rounded-xl border p-2 transition ${
                  isSelected
                    ? 'border-[#B83B2A] bg-[#FCF9F2] shadow-sm'
                    : 'border-[#1F1C18]/10 bg-[#FCF9F2]/60 hover:border-[#1F1C18]/25'
                }`}
              >
                <svg viewBox="0 0 200 200" className="h-11 w-11 sm:h-14 sm:w-14">
                  <g fill={isSelected ? '#B83B2A' : st.accentColor}>
                    {st.svgPaths.map((d, i) => (
                      <path key={i} d={d} />
                    ))}
                  </g>
                </svg>
                <span
                  className={`mt-1 font-serif-sc text-[11px] font-medium ${
                    isSelected ? 'text-[#B83B2A]' : 'text-[#5C554C]'
                  }`}
                >
                  {st.name}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* 底部交互时间轴 */}
      {stages.length > 0 && (
        <EraTimeline
          stages={stages}
          progress={progress}
          activeIndex={frame.activeIndex}
          isPlaying={isPlaying}
          speed={speed}
          onProgressChange={handleManualProgress}
          onJumpToEra={handleJumpToEra}
          onTogglePlay={handleTogglePlay}
          onReset={handleReset}
          onSpeedChange={setSpeed}
        />
      )}
    </section>
  );
}
