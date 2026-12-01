import { useState } from 'react';
import { BookMarked, Lightbulb, Quote, Volume2 } from 'lucide-react';
import type { CharacterEntry } from '../types/hanzi';
import { isSpeechSupported, speakChinese, stopSpeaking } from '../services/speechService';

interface EtymologyStoryCardProps {
  entry: CharacterEntry;
}

export function EtymologyStoryCard({ entry }: EtymologyStoryCardProps) {
  const [isReading, setIsReading] = useState(false);

  const handleReadStory = () => {
    if (isReading) {
      stopSpeaking();
      setIsReading(false);
      return;
    }
    speakChinese(entry.etymologyStory, {
      rate: 0.96,
      onStart: () => setIsReading(true),
      onEnd: () => setIsReading(false),
      onError: () => setIsReading(false),
    });
  };

  return (
    <section className="museum-card rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookMarked className="h-4 w-4 text-[#B83B2A]" />
          <h2 className="font-serif-sc text-base font-bold text-[#1F1C18]">字源解析与历史典故</h2>
        </div>

        {isSpeechSupported() && (
          <button
            type="button"
            onClick={handleReadStory}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
              isReading
                ? 'bg-[#B83B2A] text-[#FCF9F2]'
                : 'border border-[#1F1C18]/15 bg-[#FCF9F2] text-[#5C554C] hover:border-[#B83B2A]/40 hover:text-[#B83B2A]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>{isReading ? '停止朗读' : '听典故'}</span>
          </button>
        )}
      </div>

      <p className="font-serif-sc text-[15px] leading-7 text-[#2E2923]">
        {entry.etymologyStory}
      </p>

      {entry.memoryTip && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#C59B43]/35 bg-[#C59B43]/10 p-3">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#9A7B4F]" />
          <div className="text-xs leading-relaxed text-[#524328]">
            <span className="font-semibold">巧记口诀：</span>
            {entry.memoryTip}
          </div>
        </div>
      )}

      {entry.culturalQuote && (
        <div className="mt-4 border-l-3 border-[#B83B2A]/65 bg-[#EFE8DA]/55 py-2.5 pr-3 pl-3.5 rounded-r-xl">
          <div className="flex items-start gap-2">
            <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B83B2A]/70" />
            <div>
              <p className="font-serif-sc text-sm font-medium text-[#1F1C18]">
                “{entry.culturalQuote.text}”
              </p>
              <p className="mt-1 text-right text-xs text-[#8A8175]">
                —— {entry.culturalQuote.source}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
