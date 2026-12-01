import { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { Award, Eye, EyeOff, Grid2x2, PenTool, Play, RefreshCw, StepForward } from 'lucide-react';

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
  const [statusHint, setStatusHint] = useState<string>('点击「演示笔顺」观看一笔一划书写轨迹');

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
    setStatusHint('正在加载标准汉字笔顺矢量数据…');

    let cancelled = false;

    try {
      const writer = HanziWriter.create(el, char, {
        width: 220,
        height: 220,
        padding: 14,
        showOutline: true,
        showCharacter: true,
        strokeColor: '#1F1C18',
        radicalColor: '#B83B2A',
        outlineColor: '#D6CCBC',
        drawingColor: '#B83B2A',
        highlightColor: '#3A6B5C',
        strokeAnimationSpeed: 1.1,
        delayBetweenStrokes: 260,
        drawingWidth: 16,
        showHintAfterMisses: 2,
        onLoadCharDataSuccess: (data) => {
          if (cancelled) return;
          setLoadState('ready');
          setTotalStrokes(data.strokes.length);
          setStatusHint(`共 ${data.strokes.length} 画 · 点击播放笔顺或切换手写描红评测`);
        },
        onLoadCharDataError: () => {
          if (cancelled) return;
          setLoadState('error');
          setStatusHint('离线或网络受限，未能拉取远程笔顺数据；联网后自动支持 9,500+ 汉字笔顺与描红。');
        },
      });
      writerRef.current = writer;
    } catch {
      setLoadState('error');
      setStatusHint('笔顺引擎初始化失败，请刷新重试。');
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
        setStatusHint('笔顺演示完成！可点击「手写描红」亲自演练。');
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
        setStatusHint(`已演示第 ${done} / ${totalStrokes} 笔`);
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
    setStatusHint('请用鼠标或手指按正确笔顺在米字格内描红书写（错 2 次自动高亮提示）');
    writer.quiz({
      onMistake: (strokeData) => {
        setMistakes(strokeData.totalMistakes);
        setStatusHint(`第 ${strokeData.strokeNum + 1} 笔方向或顺序有误，请顺着提示轨迹再试一次`);
      },
      onCorrectStroke: (strokeData) => {
        setCurrentStroke(strokeData.strokeNum + 1);
        setStatusHint(
          strokeData.strokesRemaining > 0
            ? `很好！已完成 ${strokeData.strokeNum + 1} / ${totalStrokes} 笔，剩余 ${strokeData.strokesRemaining} 笔`
            : '最后一笔落纸生辉！'
        );
      },
      onComplete: (summary) => {
        setQuizCompleted(true);
        setCurrentStroke(totalStrokes);
        setMistakes(summary.totalMistakes);
        setStatusHint(
          summary.totalMistakes === 0
            ? '一气呵成、零失误！堪称墨宝佳作！'
            : `书写完成！共失误 ${summary.totalMistakes} 次，再练一次会更流畅。`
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
    <section className="museum-card rounded-2xl p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PenTool className="h-4 w-4 text-[#B83B2A]" />
          <h2 className="font-serif-sc text-base font-bold text-[#1F1C18]">
            标准笔顺与手写描红
          </h2>
        </div>

        {/* 模式切换胶囊 */}
        <div className="flex rounded-full border border-[#1F1C18]/12 bg-[#EFE8DA]/70 p-0.5 text-xs">
          <button
            type="button"
            onClick={handleAnimateAll}
            className={`rounded-full px-3 py-1 font-medium transition ${
              mode === 'animate'
                ? 'bg-[#1F1C18] text-[#FCF9F2]'
                : 'text-[#5C554C] hover:text-[#1F1C18]'
            }`}
          >
            笔顺动画
          </button>
          <button
            type="button"
            onClick={handleStartQuiz}
            className={`rounded-full px-3 py-1 font-medium transition ${
              mode === 'quiz'
                ? 'bg-[#B83B2A] text-[#FCF9F2]'
                : 'text-[#5C554C] hover:text-[#B83B2A]'
            }`}
          >
            手写描红
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-stretch">
        {/* 米字格/田字格书写画布 */}
        <div className="relative flex h-[224px] w-[224px] shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#B83B2A]/45 bg-[#FCF9F2] shadow-inner">
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
            viewBox="0 0 220 220"
          >
            <line x1="110" y1="0" x2="110" y2="220" stroke="#B83B2A" strokeWidth="1" strokeDasharray="4 4" />
            <line x1="0" y1="110" x2="220" y2="110" stroke="#B83B2A" strokeWidth="1" strokeDasharray="4 4" />
            {gridType === 'mi' && (
              <>
                <line x1="0" y1="0" x2="220" y2="220" stroke="#B83B2A" strokeWidth="0.7" strokeDasharray="4 6" />
                <line x1="220" y1="0" x2="0" y2="220" stroke="#B83B2A" strokeWidth="0.7" strokeDasharray="4 6" />
              </>
            )}
          </svg>

          <div
            ref={containerRef}
            className={`relative z-10 touch-none ${mode === 'quiz' ? 'cursor-crosshair' : ''}`}
          />

          {loadState === 'error' && (
            <div className="font-serif-sc absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#FCF9F2]/92 p-4 text-center">
              <span className="text-7xl font-bold text-[#1F1C18]/80">{char}</span>
              <span className="mt-2 text-[11px] text-[#8A8175]">离线静态楷书预览</span>
            </div>
          )}

          {quizCompleted && (
            <div className="seal-stamp-solid pointer-events-none absolute right-2.5 bottom-2.5 z-20 flex items-center gap-1 rounded px-2 py-1 font-serif-sc text-xs font-bold">
              <Award className="h-3.5 w-3.5" />
              <span>墨宝佳作</span>
            </div>
          )}
        </div>

        {/* 右侧控制与反馈区 */}
        <div className="flex flex-1 flex-col justify-between gap-3">
          <div className="rounded-xl border border-[#1F1C18]/10 bg-[#EFE8DA]/50 p-3">
            <div className="flex items-center justify-between text-xs text-[#5C554C]">
              <span>进度：{currentStroke} / {totalStrokes || '—'} 笔</span>
              {mode === 'quiz' && (
                <span className={mistakes > 0 ? 'text-[#B83B2A]' : 'text-[#3A6B5C]'}>
                  失误：{mistakes} 次
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#35302A]">{statusHint}</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={loadState !== 'ready'}
              onClick={handleAnimateAll}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1F1C18] px-3 py-2 text-xs font-medium text-[#FCF9F2] transition hover:bg-[#B83B2A] disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>完整演示</span>
            </button>

            <button
              type="button"
              disabled={loadState !== 'ready'}
              onClick={handleStepStroke}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-3 py-2 text-xs font-medium text-[#1F1C18] transition hover:border-[#B83B2A]/45 hover:text-[#B83B2A] disabled:opacity-45"
            >
              <StepForward className="h-3.5 w-3.5" />
              <span>逐笔拆解</span>
            </button>

            <button
              type="button"
              disabled={loadState !== 'ready'}
              onClick={handleStartQuiz}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#B83B2A]/35 bg-[#B83B2A]/8 px-3 py-2 text-xs font-medium text-[#B83B2A] transition hover:bg-[#B83B2A] hover:text-[#FCF9F2] disabled:opacity-45"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{mode === 'quiz' ? '重测描红' : '开始描红'}</span>
            </button>

            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={loadState !== 'ready'}
                onClick={handleToggleOutline}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-2 py-2 text-xs text-[#5C554C] transition hover:border-[#1F1C18]/35 disabled:opacity-45"
                title={showOutline ? '隐藏描红底字' : '显示描红底字'}
              >
                {showOutline ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>底字</span>
              </button>
              <button
                type="button"
                onClick={() => setGridType((g) => (g === 'mi' ? 'tian' : 'mi'))}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-2 py-2 text-xs text-[#5C554C] transition hover:border-[#1F1C18]/35"
                title="切换米字格/田字格"
              >
                <Grid2x2 className="h-3.5 w-3.5" />
                <span>{gridType === 'mi' ? '米格' : '田格'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
