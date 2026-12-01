import { useEffect, useState } from 'react';
import { Lightbulb, Volume2 } from 'lucide-react';
import type { CharacterEntry } from '../types/hanzi';
import { isSpeechSupported, speakChinese, stopSpeaking } from '../services/speechService';

interface EtymologyStoryCardProps {
  entry: CharacterEntry;
}

export function EtymologyStoryCard({ entry }: EtymologyStoryCardProps) {
  const [isReading, setIsReading] = useState(false);

  useEffect(() => {
    setIsReading(false);
    return () => stopSpeaking();
  }, [entry.char]);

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
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[#8A8175]">字源考据</span>
        {isSpeechSupported() && (
          <button
            type="button"
            onClick={handleReadStory}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition ${
              isReading
                ? 'bg-[#B83B2A] text-[#FCF9F2]'
                : 'text-[#5C554C] hover:bg-[#B83B2A]/8 hover:text-[#B83B2A]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>{isReading ? '停止' : '朗读典故'}</span>
          </button>
        )}
      </div>

      <p className="font-serif-sc text-[15px] leading-7.5 text-[#2E2923]">
        {entry.etymologyStory}
      </p>

      {entry.memoryTip && (
        <div className="flex items-start gap-2 rounded-xl bg-[#C59B43]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#524328]">
          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A7B4F]" />
          <span>{entry.memoryTip}</span>
        </div>
      )}

      {entry.culturalQuote && (
        <blockquote className="border-l-2 border-[#B83B2A]/60 py-1 pl-3.5">
          <p className="font-serif-sc text-sm text-[#1F1C18]">“{entry.culturalQuote.text}”</p>
          <footer className="mt-1 text-xs text-[#8A8175]">—— {entry.culturalQuote.source}</footer>
        </blockquote>
      )}
    </div>
  );
}
