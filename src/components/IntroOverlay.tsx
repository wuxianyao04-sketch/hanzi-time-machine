import { useEffect } from 'react';
import { motion } from 'framer-motion';

interface IntroOverlayProps {
  onFinish: () => void;
}

const TITLE_CHARS = ['汉', '字', '时', '光', '机'];
const ERA_TICKS = ['商 · 甲骨', '周 · 金文', '秦 · 小篆', '汉 · 隶书', '今 · 楷书'];

export function IntroOverlay({ onFinish }: IntroOverlayProps) {
  useEffect(() => {
    const timer = window.setTimeout(onFinish, 2450);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        onFinish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onFinish]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.025, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } }}
      onClick={onFinish}
      role="dialog"
      aria-label="汉字时光机开场动画"
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#F7F3EB] px-6 select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 44%, rgba(197, 155, 67, 0.13) 0%, rgba(247, 243, 235, 0) 58%)',
      }}
    >
      {/* 博物馆细线卷轴外框 */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-4 rounded-2xl border border-[#1F1C18]/10 sm:inset-7"
      >
        <div className="absolute inset-2 rounded-xl border border-[#B83B2A]/12" />
      </motion.div>

      <div className="relative z-10 flex flex-col items-center text-center">
        {/* 朱砂落印动画 */}
        <motion.div
          initial={{ opacity: 0, scale: 1.45, rotate: -6 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative mb-7"
        >
          <motion.div
            initial={{ opacity: 0.5, scale: 0.9 }}
            animate={{ opacity: 0, scale: 1.8 }}
            transition={{ duration: 1.1, delay: 0.35, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 rounded-xl border border-[#B83B2A]/45"
          />
          <div className="seal-stamp-solid flex h-14 w-14 items-center justify-center rounded-xl font-serif-sc text-lg font-bold leading-tight tracking-widest sm:h-16 sm:w-16 sm:text-xl">
            <span>
              汉<br />时
            </span>
          </div>
        </motion.div>

        {/* 主标题逐字墨韵显现 */}
        <div className="flex items-center justify-center gap-2 sm:gap-3.5">
          {TITLE_CHARS.map((ch, idx) => (
            <motion.span
              key={ch}
              initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{
                duration: 0.55,
                delay: 0.32 + idx * 0.085,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="font-serif-sc text-3xl font-bold text-[#1F1C18] sm:text-5xl"
            >
              {ch}
            </motion.span>
          ))}
        </div>

        {/* 细墨分割线由中心舒展 */}
        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.75, delay: 0.68, ease: [0.22, 1, 0.36, 1] }}
          className="my-5 h-px w-48 origin-center bg-gradient-to-r from-transparent via-[#B83B2A]/55 to-transparent sm:w-72"
        />

        {/* 五朝脉络依次浮现 */}
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] tracking-widest text-[#8A8175] sm:gap-x-4 sm:text-xs">
          {ERA_TICKS.map((label, idx) => (
            <motion.span
              key={label}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.88 + idx * 0.1 }}
              className="font-serif-sc"
            >
              {label}
            </motion.span>
          ))}
        </div>

        {/* 诗意副题 */}
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 1.25 }}
          className="font-serif-sc mt-5 text-sm tracking-[0.22em] text-[#5C554C] sm:text-base"
        >
          一字一文明 · 跨越三千年的字源之旅
        </motion.p>
      </div>

      {/* 底部轻提示：点击跳过 */}
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.75 }}
        transition={{ delay: 0.9, duration: 0.4 }}
        className="absolute bottom-8 font-serif-sc text-xs tracking-widest text-[#8A8175] sm:bottom-11"
      >
        轻触任意处进入展馆 →
      </motion.span>
    </motion.div>
  );
}
