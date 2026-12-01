import { useState } from 'react';
import { ScrollText, Volume2 } from 'lucide-react';
import type { CharacterEntry, WordItem } from '../types/hanzi';
import { isSpeechSupported, speakChinese } from '../services/speechService';

interface WordsAndIdiomsCardProps {
  entry: CharacterEntry;
}

export function WordsAndIdiomsCard({ entry }: WordsAndIdiomsCardProps) {
  const [tab, setTab] = useState<'words' | 'idioms'>('words');
  const [speakingWord, setSpeakingWord] = useState<string | null>(null);

  const list: WordItem[] = tab === 'words' ? entry.commonWords : entry.idioms;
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
    <section className="museum-card rounded-2xl p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScrollText className="h-4 w-4 text-[#B83B2A]" />
          <h2 className="font-serif-sc text-base font-bold text-[#1F1C18]">常见词语与经典成语</h2>
        </div>

        <div className="flex rounded-full border border-[#1F1C18]/12 bg-[#EFE8DA]/70 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab('words')}
            className={`rounded-full px-3 py-1 font-medium transition ${
              tab === 'words'
                ? 'bg-[#1F1C18] text-[#FCF9F2]'
                : 'text-[#5C554C] hover:text-[#1F1C18]'
            }`}
          >
            常用词语 ({entry.commonWords.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('idioms')}
            className={`rounded-full px-3 py-1 font-medium transition ${
              tab === 'idioms'
                ? 'bg-[#B83B2A] text-[#FCF9F2]'
                : 'text-[#5C554C] hover:text-[#B83B2A]'
            }`}
          >
            历史成语 ({entry.idioms.length})
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {list.map((item) => {
          const isSpeaking = speakingWord === item.word;
          return (
            <div
              key={item.word}
              className="group rounded-xl border border-[#1F1C18]/10 bg-[#FCF9F2]/85 p-3.5 transition hover:border-[#B83B2A]/35"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-serif-sc text-base font-bold text-[#1F1C18]">
                    {item.word}
                  </span>
                  <span className="text-xs text-[#8A8175]">{item.pinyin}</span>
                </div>
                {speechOk && (
                  <button
                    type="button"
                    onClick={() => handleSpeak(item.word)}
                    className={`rounded-full p-1.5 transition ${
                      isSpeaking
                        ? 'bg-[#B83B2A] text-[#FCF9F2]'
                        : 'text-[#8A8175] hover:bg-[#B83B2A]/10 hover:text-[#B83B2A]'
                    }`}
                    title={`朗读「${item.word}」`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#464038]">{item.meaning}</p>
              {item.example && (
                <p className="mt-1.5 border-t border-dashed border-[#1F1C18]/10 pt-1.5 text-[11px] text-[#7A7165]">
                  例句：{item.example}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
