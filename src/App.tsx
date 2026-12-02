import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { AiConfig, AtlasLibrarySummary, CharacterEntry } from './types/hanzi';
import { loadAtlasIndex, resolveCharacter, saveStudioCharacter } from './services/hanziService';
import { fetchAiCharacterEnrichment, loadAiConfig, saveAiConfig } from './services/aiService';
import { HeaderSearch } from './components/HeaderSearch';
import { TimeMachineStage } from './components/TimeMachineStage';
import { PronunciationCard } from './components/PronunciationCard';
import { StrokePracticeCard } from './components/StrokePracticeCard';
import { EtymologyStoryCard } from './components/EtymologyStoryCard';
import { WordsAndIdiomsCard } from './components/WordsAndIdiomsCard';
import { AiSettingsModal } from './components/AiSettingsModal';
import { CharacterStudioModal } from './components/CharacterStudioModal';
import { BookmarkExportModal } from './components/BookmarkExportModal';
import { CharacterAtlasModal } from './components/CharacterAtlasModal';
import { IntroOverlay } from './components/IntroOverlay';

type ScrollTab = 'stroke' | 'story' | 'words';

const SCROLL_TABS: { id: ScrollTab; label: string }[] = [
  { id: 'stroke', label: '笔顺描红' },
  { id: 'story', label: '字源典故' },
  { id: 'words', label: '词语成语' },
];

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [atlasSummary, setAtlasSummary] = useState<AtlasLibrarySummary | null>(null);
  const [currentEntry, setCurrentEntry] = useState<CharacterEntry | null>(null);
  const [activeTab, setActiveTab] = useState<ScrollTab>('stroke');
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => loadAiConfig());

  const [isAtlasModalOpen, setIsAtlasModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isStudioModalOpen, setIsStudioModalOpen] = useState(false);
  const [isBookmarkModalOpen, setIsBookmarkModalOpen] = useState(false);
  const [isEnrichingAi, setIsEnrichingAi] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3400);
  }, []);

  const refreshIndex = useCallback(async () => {
    const atlas = await loadAtlasIndex();
    if (atlas.totalCount > 0) {
      setAtlasSummary(atlas);
    }
  }, []);

  const handleSelectChar = useCallback(
    async (raw: string) => {
      const resolved = await resolveCharacter(raw);
      if (!resolved) {
        showToast('err', '未识别到有效汉字，请输入中文单字');
        return;
      }
      setCurrentEntry(resolved);

      if (resolved.source === 'local' && aiConfig.enabled && aiConfig.apiKey.trim()) {
        setIsEnrichingAi(true);
        try {
          const enriched = await fetchAiCharacterEnrichment(resolved.char, resolved, aiConfig);
          setCurrentEntry(enriched);
          showToast('ok', `AI 已为「${resolved.char}」生成深度字源与典故`);
        } catch (err) {
          showToast(
            'err',
            `AI 补全失败，已保留本地笔顺与读音：${err instanceof Error ? err.message : ''}`
          );
        } finally {
          setIsEnrichingAi(false);
        }
      }
    },
    [aiConfig, showToast]
  );

  useEffect(() => {
    void (async () => {
      await refreshIndex();
      const first = await resolveCharacter('日');
      if (first) setCurrentEntry(first);
    })();
  }, [refreshIndex]);

  const handleSaveAiConfig = (next: AiConfig) => {
    setAiConfig(next);
    saveAiConfig(next);
    showToast('ok', next.enabled ? 'AI 字源引擎已启用' : 'AI 设置已更新');
  };

  const handleTriggerAiEnrich = async () => {
    if (!currentEntry) return;
    if (!aiConfig.enabled || !aiConfig.apiKey.trim()) {
      setIsAiModalOpen(true);
      return;
    }
    setIsEnrichingAi(true);
    try {
      const enriched = await fetchAiCharacterEnrichment(currentEntry.char, currentEntry, aiConfig);
      setCurrentEntry(enriched);
      setActiveTab('story');
      showToast('ok', `已通过 AI 为「${currentEntry.char}」生成字源典故`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'AI 生成失败');
    } finally {
      setIsEnrichingAi(false);
    }
  };

  const handleInjectStudioChar = async (entry: CharacterEntry) => {
    saveStudioCharacter(entry);
    await refreshIndex();
    setCurrentEntry(entry);
    showToast('ok', `已将「${entry.char}」注入字库并立即呈现`);
  };

  const handleFinishIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  return (
    <div className="min-h-screen pb-10">
      <AnimatePresence>
        {showIntro && <IntroOverlay onFinish={handleFinishIntro} />}
      </AnimatePresence>

      <HeaderSearch
        totalAtlasCount={atlasSummary?.totalCount ?? 3500}
        aiEnabled={aiConfig.enabled && Boolean(aiConfig.apiKey.trim())}
        onSelectChar={(ch) => void handleSelectChar(ch)}
        onOpenAtlasModal={() => setIsAtlasModalOpen(true)}
        onOpenAiModal={() => setIsAiModalOpen(true)}
        onOpenStudioModal={() => setIsStudioModalOpen(true)}
        onOpenBookmarkModal={() => setIsBookmarkModalOpen(true)}
      />

      {toast && (
        <div className="fixed right-4 bottom-5 z-50 flex items-center gap-2 rounded-xl bg-[#1F1C18] px-4 py-2.5 text-xs text-[#FCF9F2] shadow-lg">
          {toast.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 text-[#6EC2A6]" />
          ) : (
            <AlertCircle className="h-4 w-4 text-[#F08A7B]" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* 左右 50%/50% 等宽等高对称对开册页 */}
      <main className="mx-auto max-w-6xl px-3.5 pt-4 sm:px-6 sm:pt-6">
        {!currentEntry ? (
          <div className="flex min-h-[420px] items-center justify-center font-serif-sc text-sm text-[#8A8175]">
            正在展开三千年字源画卷…
          </div>
        ) : (
          <motion.div
            key={currentEntry.char}
            initial={{ opacity: 0.72, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="grid items-stretch gap-5 sm:gap-6 lg:grid-cols-2"
          >
            {/* 左页：动态朝代起点演变舞台 */}
            <div className="flex min-w-0 flex-col">
              <TimeMachineStage
                entry={currentEntry}
                autoPlayReady={!showIntro}
                aiEnabled={aiConfig.enabled && Boolean(aiConfig.apiKey.trim())}
                isEnrichingAi={isEnrichingAi}
                onTriggerAiEnrich={() => void handleTriggerAiEnrich()}
                onOpenStudioForChar={() => setIsStudioModalOpen(true)}
              />
            </div>

            {/* 右页：等宽等高一体式典藏知识卷轴 */}
            <aside className="museum-card flex h-full min-w-0 flex-col overflow-hidden rounded-2xl">
              <PronunciationCard entry={currentEntry} />

              <div className="grid shrink-0 grid-cols-3 border-y border-[#1F1C18]/8 px-5">
                {SCROLL_TABS.map((t) => {
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`relative py-3 font-serif-sc text-sm transition ${
                        active
                          ? 'font-bold text-[#B83B2A]'
                          : 'text-[#6B6358] hover:text-[#1F1C18]'
                      }`}
                    >
                      {t.label}
                      {active && (
                        <span className="absolute right-6 bottom-0 left-6 h-0.5 rounded-full bg-[#B83B2A]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="subtle-scroll flex-1 overflow-y-auto p-5 sm:p-6">
                {activeTab === 'stroke' && <StrokePracticeCard char={currentEntry.char} />}
                {activeTab === 'story' && <EtymologyStoryCard entry={currentEntry} />}
                {activeTab === 'words' && <WordsAndIdiomsCard entry={currentEntry} />}
              </div>
            </aside>
          </motion.div>
        )}

        <footer className="mt-8 text-center font-serif-sc text-xs tracking-widest text-[#8A8175]/75">
          汉字时光机 · 收录《通用规范汉字表》一级 {atlasSummary?.totalCount ?? 3500} 字
        </footer>
      </main>

      {isAtlasModalOpen && (
        <CharacterAtlasModal
          isOpen={isAtlasModalOpen}
          atlas={atlasSummary}
          currentChar={currentEntry?.char ?? '日'}
          onClose={() => setIsAtlasModalOpen(false)}
          onSelectChar={(ch) => void handleSelectChar(ch)}
        />
      )}

      {isAiModalOpen && (
        <AiSettingsModal
          isOpen={isAiModalOpen}
          config={aiConfig}
          onClose={() => setIsAiModalOpen(false)}
          onSave={handleSaveAiConfig}
        />
      )}

      {currentEntry && isStudioModalOpen && (
        <CharacterStudioModal
          isOpen={isStudioModalOpen}
          initialEntry={currentEntry}
          onClose={() => setIsStudioModalOpen(false)}
          onInjectCharacter={(entry) => void handleInjectStudioChar(entry)}
        />
      )}

      {currentEntry && isBookmarkModalOpen && (
        <BookmarkExportModal
          isOpen={isBookmarkModalOpen}
          entry={currentEntry}
          onClose={() => setIsBookmarkModalOpen(false)}
        />
      )}
    </div>
  );
}
