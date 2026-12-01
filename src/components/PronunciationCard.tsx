import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { CharacterEntry } from '../types/hanzi';
import { isSpeechSupported, speakChinese, stopSpeaking } from '../services/speechService';

interface PronunciationCardProps {
  entry: CharacterEntry;
}

export function PronunciationCard({ entry }: PronunciationCardProps) {
  const [selectedPinyinIdx, setSelectedPinyinIdx] = useState(0);
  const [speakingMode, setSpeakingMode] = useState<'normal' | 'slow' | null>(null);

  const pinyins = entry.pinyins.length > 0 ? entry.pinyins : ['—'];
  const activePinyin = pinyins[selectedPinyinIdx] ?? pinyins[0];
  const speechOk = isSpeechSupported();

  const handleSpeak = (mode: 'normal' | 'slow') => {
    if (speakingMode === mode) {
      stopSpeaking();
      setSpeakingMode(null);
      return;
    }
    speakChinese(entry.char, {
      rate: mode === 'slow' ? 0.62 : 0.95,
      onStart: () => setSpeakingMode(mode),
      onEnd: () => setSpeakingMode(null),
      onError: () => setSpeakingMode(null),
    });
  };

  return (
    <section className="museum-card rounded-2xl p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* 楷书大字展示格 */}
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-[#B83B2A]/35 bg-[#FCF9F2]">
            <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-25" viewBox="0 0 80 80">
              <line x1="40" y1="0" x2="40" y2="80" stroke="#B83B2A" strokeDasharray="3 3" />
              <line x1="0" y1="40" x2="80" y2="40" stroke="#B83B2A" strokeDasharray="3 3" />
              <line x1="0" y1="0" x2="80" y2="80" stroke="#B83B2A" strokeDasharray="3 4" strokeWidth="0.6" />
              <line x1="80" y1="0" x2="0" y2="80" stroke="#B83B2A" strokeDasharray="3 4" strokeWidth="0.6" />
            </svg>
            <span className="font-serif-sc relative z-10 text-5xl font-bold text-[#1F1C18]">
              {entry.char}
            </span>
          </div>

          <div>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-serif-sc text-2xl font-bold tracking-wide text-[#B83B2A]">
                {activePinyin}
              </span>
              {pinyins.length > 1 && (
                <span className="rounded bg-[#9A7B4F]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#7A5E35]">
                  多音字
                </span>
              )}
            </div>

            {pinyins.length > 1 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {pinyins.map((py, idx) => (
                  <button
                    key={py}
                    type="button"
                    onClick={() => setSelectedPinyinIdx(idx)}
                    className={`rounded-full px-2.5 py-0.5 text-xs transition ${
                      idx === selectedPinyinIdx
                        ? 'bg-[#B83B2A] text-[#FCF9F2]'
                        : 'border border-[#1F1C18]/15 bg-[#FCF9F2] text-[#5C554C] hover:border-[#B83B2A]/40'
                    }`}
                  >
                    {py}
                  </button>
                ))}
              </div>
            )}

            {/* 语音朗读控制 */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!speechOk}
                onClick={() => handleSpeak('normal')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition disabled:opacity-45 ${
                  speakingMode === 'normal'
                    ? 'bg-[#B83B2A] text-[#FCF9F2]'
                    : 'border border-[#1F1C18]/15 bg-[#FCF9F2] text-[#1F1C18] hover:border-[#B83B2A]/45 hover:text-[#B83B2A]'
                }`}
              >
                {speechOk ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span>{speakingMode === 'normal' ? '朗读中…' : '标准读音'}</span>
              </button>

              <button
                type="button"
                disabled={!speechOk}
                onClick={() => handleSpeak('slow')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition disabled:opacity-45 ${
                  speakingMode === 'slow'
                    ? 'bg-[#3A6B5C] text-[#FCF9F2]'
                    : 'border border-[#1F1C18]/15 bg-[#FCF9F2] text-[#5C554C] hover:border-[#3A6B5C]/45 hover:text-[#3A6B5C]'
                }`}
              >
                <span>{speakingMode === 'slow' ? '慢读中…' : '慢速跟读'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 字形结构参数条 */}
      <div className="mt-4 grid grid-cols-4 gap-2 border-t border-[#1F1C18]/10 pt-3.5 text-center">
        <div className="rounded-lg bg-[#EFE8DA]/60 px-2 py-2">
          <div className="text-[11px] text-[#8A8175]">部首</div>
          <div className="font-serif-sc mt-0.5 text-sm font-semibold text-[#1F1C18]">
            {entry.radical || '—'}
          </div>
        </div>
        <div className="rounded-lg bg-[#EFE8DA]/60 px-2 py-2">
          <div className="text-[11px] text-[#8A8175]">笔画</div>
          <div className="font-serif-sc mt-0.5 text-sm font-semibold text-[#1F1C18]">
            {entry.strokeCount > 0 ? `${entry.strokeCount} 画` : '动态识别'}
          </div>
        </div>
        <div className="rounded-lg bg-[#EFE8DA]/60 px-2 py-2">
          <div className="text-[11px] text-[#8A8175]">结构</div>
          <div className="font-serif-sc mt-0.5 text-sm font-semibold text-[#1F1C18]">
            {entry.structure}
          </div>
        </div>
        <div className="rounded-lg bg-[#EFE8DA]/60 px-2 py-2">
          <div className="text-[11px] text-[#8A8175]">六书</div>
          <div className="font-serif-sc mt-0.5 text-sm font-semibold text-[#B83B2A]">
            {entry.creationMethod}
          </div>
        </div>
      </div>
    </section>
  );
}
