import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { CharacterEntry } from '../types/hanzi';
import { isSpeechSupported, speakChinese, stopSpeaking } from '../services/speechService';

interface PronunciationCardProps {
  entry: CharacterEntry;
}

export function PronunciationCard({ entry }: PronunciationCardProps) {
  const [selectedPinyinIdx, setSelectedPinyinIdx] = useState(0);
  const [speakingMode, setSpeakingMode] = useState<'normal' | 'slow' | null>(null);

  useEffect(() => {
    setSelectedPinyinIdx(0);
    setSpeakingMode(null);
    return () => stopSpeaking();
  }, [entry.char]);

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
    <div className="flex items-center gap-4 px-5 pt-5 pb-4">
      {/* 精巧米字格楷书 */}
      <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#B83B2A]/28 bg-[#FAF6EE]">
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-20" viewBox="0 0 64 64">
          <line x1="32" y1="0" x2="32" y2="64" stroke="#B83B2A" strokeDasharray="2 3" />
          <line x1="0" y1="32" x2="64" y2="32" stroke="#B83B2A" strokeDasharray="2 3" />
        </svg>
        <span className="font-serif-sc relative z-10 text-4xl font-bold text-[#1F1C18]">
          {entry.char}
        </span>
      </div>

      {/* 拼音 + 发音 + 单行精简参数 */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-serif-sc text-2xl font-bold tracking-wide text-[#B83B2A]">
            {activePinyin}
          </span>

          {pinyins.length > 1 && (
            <div className="flex items-center gap-1">
              {pinyins.map((py, idx) => (
                <button
                  key={py}
                  type="button"
                  onClick={() => setSelectedPinyinIdx(idx)}
                  className={`rounded-full px-2 py-0.5 text-[11px] transition ${
                    idx === selectedPinyinIdx
                      ? 'bg-[#B83B2A]/12 font-medium text-[#B83B2A]'
                      : 'text-[#8A8175] hover:text-[#1F1C18]'
                  }`}
                >
                  {py}
                </button>
              ))}
            </div>
          )}

          {speechOk && (
            <div className="ml-auto flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleSpeak('normal')}
                title="标准读音"
                className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
                  speakingMode === 'normal'
                    ? 'bg-[#B83B2A] text-[#FCF9F2]'
                    : 'text-[#5C554C] hover:bg-[#B83B2A]/10 hover:text-[#B83B2A]'
                }`}
              >
                <Volume2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleSpeak('slow')}
                title="慢速跟读"
                className={`rounded-full px-2 py-0.5 text-[11px] transition ${
                  speakingMode === 'slow'
                    ? 'bg-[#3A6B5C] text-[#FCF9F2]'
                    : 'text-[#8A8175] hover:bg-[#1F1C18]/6 hover:text-[#1F1C18]'
                }`}
              >
                慢读
              </button>
            </div>
          )}
        </div>

        <p className="mt-1.5 text-xs text-[#8A8175]">
          部首 <span className="text-[#464038]">{entry.radical || '—'}</span>
          <span className="mx-1.5">·</span>
          <span className="text-[#464038]">
            {entry.strokeCount > 0 ? `${entry.strokeCount} 画` : '标准笔顺'}
          </span>
          <span className="mx-1.5">·</span>
          <span className="text-[#464038]">{entry.structure}</span>
        </p>
      </div>
    </div>
  );
}
