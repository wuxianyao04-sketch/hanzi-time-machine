import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { CharacterEntry, WordItem } from '../types/hanzi';
import { isSpeechSupported, speakChinese, stopSpeaking } from '../services/speechService';

interface WordsAndIdiomsCardProps {
  entry: CharacterEntry;
}

export function WordsAndIdiomsCard({ entry }: WordsAndIdiomsCardProps) {
  const [subTab, setSubTab] = useState<'words' | 'idioms'>('words');
  const [speakingWord, setSpeakingWord] = useState<string | null>(null);

  useEffect(() => {
    setSpeakingWord(null);
    if (subTab === 'idioms' && entry.idioms.length === 0) {
      setSubTab('words');
    }
    return () => stopSpeaking();
  }, [entry.char, entry.idioms.length, subTab]);

  const list: WordItem[] = subTab === 'words' ? entry.commonWords : entry.idioms;
  const speechOk = isSpeechSupported();

  const handleSpeak = (word: string) => {
    if (!speechOk) return;
    speakChinese(word, {
      rate: 0.92,
      onStart: () => setSpeakingWord(word),
      onEnd: () => setSpeakingWord(null),
      onError: () => setSpeakingWord(null),
    });
  };

  return (
    <div>
      {/* 轻量二级切换 */}
      <div className="mb-3 flex items-center gap-3 text-xs">
        <button
          type="button"
          onClick={() => setSubTab('words')}
          className={`rounded-full px-3 py-1 transition ${
            subTab === 'words'
              ? 'bg-[#1F1C18] font-medium text-[#FCF9F2]'
              : 'text-[#8A8175] hover:text-[#1F1C18]'
          }`}
        >
          常见词语 ({entry.commonWords.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('idioms')}
          className={`rounded-full px-3 py-1 transition ${
            subTab === 'idioms'
              ? 'bg-[#B83B2A] font-medium text-[#FCF9F2]'
              : 'text-[#8A8175] hover:text-[#B83B2A]'
          }`}
        >
          历史成语 ({entry.idioms.length})
        </button>
      </div>

      {/* 通透无重边框列表，点击整条即可发音 */}
      {list.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#8A8175]">
          该字暂未收录高频四字成语，可切换「常见词语」或启用 AI 引擎实时扩展。
        </p>
      ) : (
        <div className="divide-y divide-[#1F1C18]/7">
          {list.map((item) => {
            const isSpeaking = speakingWord === item.word;
            return (
              <button
                key={item.word}
                type="button"
                onClick={() => handleSpeak(item.word)}
                className="group block w-full rounded-lg px-2 py-3 -mx-2 text-left transition first:pt-1 last:pb-0 hover:bg-[#EFE8DA]/35"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-serif-sc text-[15px] font-bold text-[#1F1C18] group-hover:text-[#B83B2A]">
                      {item.word}
                    </span>
                    {item.pinyin && <span className="text-xs text-[#8A8175]">{item.pinyin}</span>}
                  </div>
                  {speechOk && (
                    <Volume2
                      className={`h-3.5 w-3.5 shrink-0 transition ${
                        isSpeaking
                          ? 'text-[#B83B2A]'
                          : 'text-[#8A8175]/50 group-hover:text-[#B83B2A]'
                      }`}
                    />
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#5C554C]">{item.meaning}</p>
                {item.example && (
                  <p className="mt-1 text-[11px] text-[#8A8175]">例：{item.example}</p>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
