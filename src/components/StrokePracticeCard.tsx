import { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { Award, Eye, EyeOff, Grid2x2, PenTool, Play, StepForward } from 'lucide-react';

interface StrokePracticeCardProps {
  char: string;
}

export function StrokePracticeCard({ char }: StrokePracticeCardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<HanziWriter | null>(null);

  const [mode, setMode] = useState<'animate' | 'quiz'>('animate');
  const [gridType, setGridType] = useState<'mi' | 'tian'>('mi');
  const [showOutline, setShowOutline] = useState(true);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [totalStrokes, setTotalStrokes] = useState<number>(0);
  const [currentStroke, setCurrentStroke] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  const [quizCompleted, setQuizCompleted] = useState<boolean>(false);
  const [statusHint, setStatusHint] = useState<string>('点击「演示」观看笔顺，或点「描红」手写练习');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.innerHTML = '';
    writerRef.current = null;
    setLoadState('loading');
    setCurrentStroke(0);
    setMistakes(0);
    setQuizCompleted(false);
    setMode('animate');
    setStatusHint('加载笔顺数据中…');

    let cancelled = false;

    try {
      const writer = HanziWriter.create(el, char, {
        width: 244,
        height: 244,
        padding: 16,
        showOutline: true,
        showCharacter: true,
        strokeColor: '#1F1C18',
        radicalColor: '#B83B2A',
        outlineColor: '#DDD4C5',
        drawingColor: '#B83B2A',
        highlightColor: '#3A6B5C',
        strokeAnimationSpeed: 1.1,
        delayBetweenStrokes: 250,
        drawingWidth: 16,
        showHintAfterMisses: 2,
        onLoadCharDataSuccess: (data) => {
          if (cancelled) return;
          setLoadState('ready');
          setTotalStrokes(data.strokes.length);
          setStatusHint(`共 ${data.strokes.length} 画 · 点击演示或开始描红`);
        },
        onLoadCharDataError: () => {
          if (cancelled) return;
          setLoadState('error');
          setStatusHint('当前网络未能拉取笔顺数据，已为您展示楷书对照');
        },
      });
      writerRef.current = writer;
    } catch {
      setLoadState('error');
      setStatusHint('笔顺画布初始化失败');
    }

    return () => {
      cancelled = true;
      writerRef.current = null;
    };
  }, [char]);

  const handleAnimateAll = () => {
    const writer = writerRef.current;
    if (!writer || loadState !== 'ready') return;
    setMode('animate');
    setQuizCompleted(false);
    setCurrentStroke(0);
    setStatusHint('正在演示标准楷书笔顺…');
    writer.cancelQuiz();
    writer.animateCharacter({
      onComplete: () => {
        setCurrentStroke(totalStrokes);
        setStatusHint('演示完成，可点击「描红」亲手写一遍');
      },
    });
  };

  const handleStepStroke = () => {
    const writer = writerRef.current;
    if (!writer || loadState !== 'ready' || totalStrokes === 0) return;
    setMode('animate');
    setQuizCompleted(false);
    writer.cancelQuiz();
    const nextIdx = currentStroke >= totalStrokes ? 0 : currentStroke;
    if (nextIdx === 0) {
      writer.hideCharacter();
    }
    writer.animateStroke(nextIdx, {
      onComplete: () => {
        const done = nextIdx + 1;
        setCurrentStroke(done);
        setStatusHint(`第 ${done} / ${totalStrokes} 笔`);
      },
    });
  };

  const handleStartQuiz = () => {
    const writer = writerRef.current;
    if (!writer || loadState !== 'ready') return;
    setMode('quiz');
    setQuizCompleted(false);
    setMistakes(0);
    setCurrentStroke(0);
    setStatusHint('请在米字格内按笔顺书写（错 2 次自动提示）');
    writer.quiz({
      onMistake: (strokeData) => {
        setMistakes(strokeData.totalMistakes);
        setStatusHint(`第 ${strokeData.strokeNum + 1} 笔有误，请顺着提示方向重试`);
      },
      onCorrectStroke: (strokeData) => {
        setCurrentStroke(strokeData.strokeNum + 1);
        setStatusHint(
          strokeData.strokesRemaining > 0
            ? `已完成 ${strokeData.strokeNum + 1} / ${totalStrokes} 笔`
            : '最后一笔落纸生辉！'
        );
      },
      onComplete: (summary) => {
        setQuizCompleted(true);
        setCurrentStroke(totalStrokes);
        setMistakes(summary.totalMistakes);
        setStatusHint(
          summary.totalMistakes === 0
            ? '零失误完成，堪称墨宝佳作！'
            : `完成描红（失误 ${summary.totalMistakes} 次）`
        );
      },
    });
  };

  const handleToggleOutline = () => {
    const writer = writerRef.current;
    if (!writer || loadState !== 'ready') return;
    const next = !showOutline;
    setShowOutline(next);
    if (next) writer.showOutline();
    else writer.hideOutline();
  };

  return (
    <div className="flex h-full flex-col items-center justify-center py-3">
      {/* 居中米字格画布 + 右上角极简微图标 */}
      <div className="relative flex h-[256px] w-[256px] items-center justify-center overflow-hidden rounded-2xl border border-[#B83B2A]/35 bg-[#FAF6EE]">
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-30" viewBox="0 0 224 224">
          <line x1="112" y1="0" x2="112" y2="224" stroke="#B83B2A" strokeWidth="0.9" strokeDasharray="4 4" />
          <line x1="0" y1="112" x2="224" y2="112" stroke="#B83B2A" strokeWidth="0.9" strokeDasharray="4 4" />
          {gridType === 'mi' && (
            <>
              <line x1="0" y1="0" x2="224" y2="224" stroke="#B83B2A" strokeWidth="0.6" strokeDasharray="4 6" />
              <line x1="224" y1="0" x2="0" y2="224" stroke="#B83B2A" strokeWidth="0.6" strokeDasharray="4 6" />
            </>
          )}
        </svg>

        {/* 角落轻量辅助图标：底字显隐 + 米/田格切换 */}
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1">
          <button
            type="button"
            disabled={loadState !== 'ready'}
            onClick={handleToggleOutline}
            title={showOutline ? '隐藏底字' : '显示底字'}
            className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FCF9F2]/85 text-[#8A8175] transition hover:text-[#1F1C18] disabled:opacity-40"
          >
            {showOutline ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setGridType((g) => (g === 'mi' ? 'tian' : 'mi'))}
            title={gridType === 'mi' ? '切换为田字格' : '切换为米字格'}
            className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FCF9F2]/85 text-[#8A8175] transition hover:text-[#1F1C18]"
          >
            <Grid2x2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div
          ref={containerRef}
          className={`relative z-10 touch-none ${mode === 'quiz' ? 'cursor-crosshair' : ''}`}
        />

        {loadState === 'error' && (
          <div className="font-serif-sc absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#FAF6EE]/95">
            <span className="text-7xl font-bold text-[#1F1C18]/80">{char}</span>
          </div>
        )}

        {quizCompleted && (
          <div className="seal-stamp-solid pointer-events-none absolute right-2.5 bottom-2.5 z-20 flex items-center gap-1 rounded px-2 py-0.5 font-serif-sc text-[11px] font-bold">
            <Award className="h-3 w-3" />
            <span>墨宝佳作</span>
          </div>
        )}
      </div>

      {/* 精简一行状态提示 */}
      <p className="mt-3 text-center text-xs text-[#6B6358]">
        {statusHint}
        {mode === 'quiz' && mistakes > 0 && (
          <span className="ml-2 text-[#B83B2A]">（失误 {mistakes} 次）</span>
        )}
      </p>

      {/* 极简三键控制栏 */}
      <div className="mt-3.5 flex items-center justify-center gap-2">
        <button
          type="button"
          disabled={loadState !== 'ready'}
          onClick={handleAnimateAll}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition disabled:opacity-45 ${
            mode === 'animate'
              ? 'bg-[#1F1C18] text-[#FCF9F2] hover:bg-[#35302A]'
              : 'border border-[#1F1C18]/15 bg-[#FCF9F2] text-[#1F1C18] hover:border-[#1F1C18]/35'
          }`}
        >
          <Play className="h-3 w-3 fill-current" />
          <span>演示笔顺</span>
        </button>

        <button
          type="button"
          disabled={loadState !== 'ready'}
          onClick={handleStepStroke}
          className="inline-flex items-center gap-1 rounded-full border border-[#1F1C18]/14 bg-[#FCF9F2] px-3.5 py-1.5 text-xs text-[#5C554C] transition hover:border-[#1F1C18]/35 hover:text-[#1F1C18] disabled:opacity-45"
        >
          <StepForward className="h-3.5 w-3.5" />
          <span>逐笔</span>
        </button>

        <button
          type="button"
          disabled={loadState !== 'ready'}
          onClick={handleStartQuiz}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition disabled:opacity-45 ${
            mode === 'quiz'
              ? 'bg-[#B83B2A] text-[#FCF9F2] hover:bg-[#8E2417]'
              : 'border border-[#B83B2A]/35 bg-[#B83B2A]/6 text-[#B83B2A] hover:bg-[#B83B2A] hover:text-[#FCF9F2]'
          }`}
        >
          <PenTool className="h-3 w-3" />
          <span>{mode === 'quiz' ? '重测描红' : '手写描红'}</span>
        </button>
      </div>
    </div>
  );
}
