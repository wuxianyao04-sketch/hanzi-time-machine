import { useMemo, useState } from 'react';
import { Download, PlusCircle, Sparkles, Wand2, X } from 'lucide-react';
import {
  DEFAULT_ERAS_META,
  type CharacterEntry,
  type CreationMethod,
  type ScriptEraId,
  type ScriptStage,
} from '../types/hanzi';
import { compileMorphTimeline } from '../utils/morphEngine';

interface CharacterStudioModalProps {
  isOpen: boolean;
  initialEntry: CharacterEntry;
  onClose: () => void;
  onInjectCharacter: (entry: CharacterEntry) => void;
}

const SAMPLE_LIN_PATHS: Record<ScriptEraId, string[]> = {
  oracle: [
    'M 64 34 L 72 34 L 72 164 L 64 164 Z',
    'M 68 74 L 38 48 L 44 42 L 72 68 Z',
    'M 68 74 L 94 48 L 88 42 L 64 68 Z',
    'M 68 122 L 40 154 L 46 160 L 72 128 Z',
    'M 68 122 L 94 154 L 88 160 L 64 128 Z',
    'M 132 34 L 140 34 L 140 164 L 132 164 Z',
    'M 136 74 L 106 48 L 112 42 L 140 68 Z',
    'M 136 74 L 164 48 L 158 42 L 132 68 Z',
    'M 136 122 L 108 154 L 114 160 L 140 128 Z',
    'M 136 122 L 164 154 L 158 160 L 132 128 Z',
  ],
  bronze: [
    'M 62 34 L 73 34 L 73 166 L 62 166 Z',
    'M 36 62 L 96 62 L 96 72 L 36 72 Z',
    'M 66 112 L 38 154 L 47 160 L 73 120 Z',
    'M 68 112 L 96 154 L 87 160 L 62 120 Z',
    'M 130 34 L 141 34 L 141 166 L 130 166 Z',
    'M 104 62 L 164 62 L 164 72 L 104 72 Z',
    'M 134 112 L 106 154 L 115 160 L 141 120 Z',
    'M 136 112 L 164 154 L 155 160 L 130 120 Z',
  ],
  seal: [
    'M 62 32 L 71 32 L 71 168 L 62 168 Z',
    'M 36 72 L 94 72 L 94 80 L 36 80 Z',
    'M 64 80 L 36 156 L 44 160 L 71 86 Z',
    'M 68 80 L 94 156 L 86 160 L 61 86 Z',
    'M 130 32 L 139 32 L 139 168 L 130 168 Z',
    'M 104 72 L 164 72 L 164 80 L 104 80 Z',
    'M 132 80 L 104 156 L 112 160 L 139 86 Z',
    'M 136 80 L 166 156 L 158 160 L 129 86 Z',
  ],
  clerical: [
    'M 34 74 L 92 74 L 92 84 L 34 84 Z',
    'M 62 32 L 72 32 L 72 168 L 62 168 Z',
    'M 64 84 L 34 152 L 43 158 L 72 90 Z',
    'M 68 96 L 94 134 L 86 140 L 62 104 Z',
    'M 102 74 L 166 74 L 166 84 L 102 84 Z',
    'M 130 30 L 140 30 L 140 168 L 130 168 Z',
    'M 132 84 L 100 156 L 109 162 L 140 90 Z',
    'M 136 84 L 170 156 L 161 162 L 128 90 Z',
  ],
  regular: [
    'M 34 74 L 90 74 L 90 83 L 34 83 Z',
    'M 62 30 L 72 30 L 72 170 L 62 170 Z',
    'M 63 83 L 34 150 L 43 156 L 71 90 Z',
    'M 68 98 L 94 130 L 86 138 L 62 106 Z',
    'M 100 72 L 166 72 L 166 81 L 100 81 Z',
    'M 130 28 L 140 28 L 140 172 L 130 172 Z',
    'M 131 81 L 98 154 L 107 160 L 139 88 Z',
    'M 136 81 L 170 156 L 160 162 L 128 88 Z',
  ],
};

export function CharacterStudioModal({
  isOpen,
  initialEntry,
  onClose,
  onInjectCharacter,
}: CharacterStudioModalProps) {
  const [char, setChar] = useState(initialEntry.char);
  const [pinyinText, setPinyinText] = useState(initialEntry.pinyins.join(', '));
  const [radical, setRadical] = useState(initialEntry.radical || '');
  const [strokeCount, setStrokeCount] = useState(initialEntry.strokeCount || 4);
  const [structure, setStructure] = useState(initialEntry.structure || '独体字');
  const [creationMethod, setCreationMethod] = useState<CreationMethod>(initialEntry.creationMethod);
  const [coreMeaning, setCoreMeaning] = useState(initialEntry.coreMeaning);
  const [etymologyStory, setEtymologyStory] = useState(initialEntry.etymologyStory);
  const [activeEra, setActiveEra] = useState<ScriptEraId>('oracle');
  const [previewProgress, setPreviewProgress] = useState(0);

  const [pathsMap, setPathsMap] = useState<Record<ScriptEraId, string>>(() => {
    const map = {} as Record<ScriptEraId, string>;
    for (const meta of DEFAULT_ERAS_META) {
      const found = initialEntry.stages?.find((s) => s.id === meta.id);
      map[meta.id] = (found?.svgPaths ?? []).join('\n');
    }
    return map;
  });

  const [notesMap, setNotesMap] = useState<Record<ScriptEraId, string>>(() => {
    const map = {} as Record<ScriptEraId, string>;
    for (const meta of DEFAULT_ERAS_META) {
      const found = initialEntry.stages?.find((s) => s.id === meta.id);
      map[meta.id] = found?.evolutionNote ?? `${meta.dynasty}${meta.name}阶段字形特征。`;
    }
    return map;
  });

  const stages: ScriptStage[] = useMemo(
    () =>
      DEFAULT_ERAS_META.map((meta) => ({
        ...meta,
        svgPaths: (pathsMap[meta.id] || '')
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        evolutionNote: notesMap[meta.id] || '',
      })),
    [pathsMap, notesMap]
  );

  const canPreviewMorph = stages.every((s) => s.svgPaths.length > 0);
  const previewFrame = useMemo(() => {
    if (!canPreviewMorph) return null;
    return compileMorphTimeline(stages).sample(previewProgress);
  }, [canPreviewMorph, stages, previewProgress]);

  if (!isOpen) return null;

  const handleLoadDemoLin = () => {
    setChar('林');
    setPinyinText('lín');
    setRadical('木');
    setStrokeCount(8);
    setStructure('左右结构');
    setCreationMethod('会意');
    setCoreMeaning('双木并立，会意成片生长的树林。');
    setEtymologyStory(
      '《说文解字》云：「林，平土有丛木曰林，从二木。」甲骨文「林」由两棵并排生长的大树组成，以简驭繁表达树木繁茂成片之意；三木相叠则成「森」，展现先民极富逻辑美感的叠象会意造字智慧。'
    );
    const nextPaths = {} as Record<ScriptEraId, string>;
    const nextNotes: Record<ScriptEraId, string> = {
      oracle: '两棵完整甲骨大树并肩而立，直观描绘丛林意象。',
      bronze: '金文双木浑厚对称，枝干舒展有力。',
      seal: '小篆双木修长齐整，线条婉转匀称。',
      clerical: '隶书左木捺画收作点，右木舒展避让，尽显结字法度。',
      regular: '楷书八笔左收右放、疏密和谐，成为经典左右会意字范本。',
    };
    for (const meta of DEFAULT_ERAS_META) {
      nextPaths[meta.id] = SAMPLE_LIN_PATHS[meta.id].join('\n');
    }
    setPathsMap(nextPaths);
    setNotesMap(nextNotes);
    setPreviewProgress(0);
  };

  const buildEntry = (): CharacterEntry => {
    const cleanChar = (char.match(/[\u4e00-\u9fff]/)?.[0] ?? '林');
    const pinyins = pinyinText
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    // 保留有效动态朝代起点：优先从第一条非空路径所在朝代起步，否则沿用原字起点
    const firstVectorIdx = stages.findIndex((s) => s.svgPaths.length > 0);
    const initialOriginIdx = initialEntry.originEra
      ? DEFAULT_ERAS_META.findIndex((m) => m.id === initialEntry.originEra)
      : 0;
    const startIdx = firstVectorIdx >= 0 ? firstVectorIdx : Math.max(0, initialOriginIdx);
    const finalStages = stages.slice(startIdx);
    const originEra = finalStages[0]?.id ?? 'regular';

    return {
      char: cleanChar,
      pinyins: pinyins.length > 0 ? pinyins : ['lín'],
      radical: radical || cleanChar,
      strokeCount: Math.max(1, Number(strokeCount) || 1),
      structure: structure || '独体字',
      creationMethod,
      category: '字库工坊',
      originEra,
      coreMeaning: coreMeaning || `汉字「${cleanChar}」的本义与字源演变。`,
      stages: finalStages,
      etymologyStory: etymologyStory || `汉字「${cleanChar}」的历史演变与文化典故。`,
      memoryTip: '通过字库工坊自定义录入，刷新后仍保留在本地浏览器。',
      commonWords:
        cleanChar === '林'
          ? [
              { word: '森林', pinyin: 'sēn lín', meaning: '大片茂密的树林。' },
              { word: '竹林', pinyin: 'zhú lín', meaning: '成片翠绿的竹丛。' },
              { word: '林荫', pinyin: 'lín yīn', meaning: '树木枝叶遮蔽形成的清凉绿荫。' },
            ]
          : initialEntry.char === cleanChar
            ? initialEntry.commonWords
            : [{ word: `${cleanChar}字`, pinyin: pinyins[0] || '', meaning: '自定义扩展词条。' }],
      idioms:
        cleanChar === '林'
          ? [
              { word: '独木不成林', pinyin: 'dú mù bù chéng lín', meaning: '比喻个人力量有限，众人协作方成大事。' },
              { word: '枪林弹雨', pinyin: 'qiāng lín dàn yǔ', meaning: '形容战斗极为激烈。' },
            ]
          : initialEntry.char === cleanChar
            ? initialEntry.idioms
            : [{ word: '博古通今', pinyin: 'bó gǔ tōng jīn', meaning: '通晓古今文化源流。' }],
      source: 'studio',
    };
  };

  const handleInject = () => {
    const entry = buildEntry();
    onInjectCharacter(entry);
    onClose();
  };

  const handleExportJson = () => {
    const entry = buildEntry();
    const { source: _ignored, ...schemaCompliant } = entry;
    void _ignored;
    const blob = new Blob([JSON.stringify(schemaCompliant, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hanzi_${entry.char}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1C18]/50 p-3 backdrop-blur-xs sm:p-5">
      <div className="museum-card xuan-paper-surface flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F1C18]/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-[#3A6B5C]" />
            <div>
              <h2 className="font-serif-sc text-lg font-bold text-[#1F1C18]">
                字库工坊 · 零代码扩展汉字库
              </h2>
              <p className="text-[11px] text-[#5C554C]">
                支持粘贴 Figma / Illustrator / Python 字体脚本导出的 200×200 五体 SVG 路径，实时预览形变并一键入库
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadDemoLin}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#3A6B5C]/35 bg-[#3A6B5C]/10 px-3 py-1.5 text-xs font-medium text-[#2A5245] hover:bg-[#3A6B5C] hover:text-[#FCF9F2]"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>一键填入「林」字扩展演示</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1 text-[#8A8175] hover:bg-[#1F1C18]/8 hover:text-[#1F1C18]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="subtle-scroll grid flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
          {/* 左侧：汉字元数据 + 五体 SVG 编辑 */}
          <div className="space-y-4 lg:col-span-7">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs text-[#5C554C]">汉字</label>
                <input
                  type="text"
                  maxLength={2}
                  value={char}
                  onChange={(e) => setChar(e.target.value)}
                  className="font-serif-sc w-full rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-3 py-1.5 text-center text-lg font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#5C554C]">拼音（逗号分隔）</label>
                <input
                  type="text"
                  value={pinyinText}
                  onChange={(e) => setPinyinText(e.target.value)}
                  className="w-full rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#5C554C]">造字法</label>
                <select
                  value={creationMethod}
                  onChange={(e) => setCreationMethod(e.target.value as CreationMethod)}
                  className="w-full rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-2.5 py-2 text-sm"
                >
                  <option value="象形">象形</option>
                  <option value="指事">指事</option>
                  <option value="会意">会意</option>
                  <option value="形声">形声</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#5C554C]">部首 / 笔画</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={radical}
                    onChange={(e) => setRadical(e.target.value)}
                    placeholder="木"
                    className="w-1/2 rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-2 py-2 text-center text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    value={strokeCount}
                    onChange={(e) => setStrokeCount(Number(e.target.value))}
                    className="w-1/2 rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-2 py-2 text-center text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-[#5C554C]">字形结构</label>
                <input
                  type="text"
                  value={structure}
                  onChange={(e) => setStructure(e.target.value)}
                  className="w-full rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-3 py-1.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-[#5C554C]">本义概括</label>
                <input
                  type="text"
                  value={coreMeaning}
                  onChange={(e) => setCoreMeaning(e.target.value)}
                  className="w-full rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#5C554C]">字源典故</label>
              <textarea
                rows={2}
                value={etymologyStory}
                onChange={(e) => setEtymologyStory(e.target.value)}
                className="w-full rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-3 py-2 text-xs leading-relaxed"
              />
            </div>

            {/* 五体 SVG 路径标签页 */}
            <div className="rounded-xl border border-[#1F1C18]/12 bg-[#FCF9F2] p-3">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {DEFAULT_ERAS_META.map((meta) => (
                  <button
                    key={meta.id}
                    type="button"
                    onClick={() => setActiveEra(meta.id)}
                    className={`rounded-lg px-2.5 py-1 font-serif-sc text-xs font-semibold transition ${
                      activeEra === meta.id
                        ? 'bg-[#B83B2A] text-[#FCF9F2]'
                        : 'bg-[#EFE8DA] text-[#5C554C] hover:text-[#1F1C18]'
                    }`}
                  >
                    {meta.name}
                  </button>
                ))}
              </div>

              <label className="mb-1 block text-[11px] text-[#8A8175]">
                SVG 闭合路径（viewBox="0 0 200 200"，每行一条 path 的 d 属性）：
              </label>
              <textarea
                rows={5}
                value={pathsMap[activeEra]}
                onChange={(e) => setPathsMap({ ...pathsMap, [activeEra]: e.target.value })}
                placeholder="M 50 40 L 150 40 L 150 160 L 50 160 Z"
                className="w-full rounded-lg border border-[#1F1C18]/12 bg-[#F7F3EB] p-2 font-mono text-[11px] text-[#1F1C18]"
              />

              <label className="mt-2 mb-1 block text-[11px] text-[#8A8175]">该阶段演变说明：</label>
              <input
                type="text"
                value={notesMap[activeEra]}
                onChange={(e) => setNotesMap({ ...notesMap, [activeEra]: e.target.value })}
                className="w-full rounded-lg border border-[#1F1C18]/12 bg-[#F7F3EB] px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* 右侧：实时 Flubber 形变预览台 */}
          <div className="flex flex-col justify-between rounded-xl border border-[#1F1C18]/12 bg-[#EFE8DA]/55 p-4 lg:col-span-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-serif-sc text-sm font-bold text-[#1F1C18]">
                  实时五体形变预览
                </span>
                <span className="text-[11px] text-[#8A8175]">
                  {previewFrame ? previewFrame.activeStage.name : '请补全五体路径'}
                </span>
              </div>

              <div className="flex h-56 items-center justify-center rounded-xl border border-[#1F1C18]/10 bg-[#FCF9F2]">
                {previewFrame ? (
                  <svg viewBox="0 0 200 200" className="h-44 w-44">
                    <g fill={previewFrame.blendedColor}>
                      {previewFrame.paths.map((d, i) => (
                        <path key={i} d={d} />
                      ))}
                    </g>
                  </svg>
                ) : (
                  <div className="px-4 text-center text-xs text-[#8A8175]">
                    点击右上角「一键填入『林』字扩展演示」即可立刻测试五体形变预览与入库流程。
                  </div>
                )}
              </div>

              <div className="mt-3">
                <input
                  type="range"
                  min={0}
                  max={1000}
                  disabled={!canPreviewMorph}
                  value={Math.round(previewProgress * 1000)}
                  onChange={(e) => setPreviewProgress(Number(e.target.value) / 1000)}
                  className="era-slider disabled:opacity-40"
                />
                <div className="mt-1 flex justify-between text-[10px] text-[#8A8175]">
                  <span>甲骨</span>
                  <span>金文</span>
                  <span>小篆</span>
                  <span>隶书</span>
                  <span>楷书</span>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-[#3A6B5C]/25 bg-[#3A6B5C]/8 p-3 text-[11px] leading-relaxed text-[#2A5245]">
              <div className="mb-1 flex items-center gap-1 font-semibold">
                <Sparkles className="h-3.5 w-3.5" />
                <span>后期 3,500 字批量扩展说明</span>
              </div>
              项目配套 <code className="rounded bg-white/60 px-1">tools/font_to_svg_template.py</code>（由 <code className="rounded bg-white/60 px-1">uv</code> 隔离运行），可直接从开源五体 TTF/OTF 字体一键提取标准化 JSON 字包放入 <code className="rounded bg-white/60 px-1">public/data/packs/</code>。
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1F1C18]/10 px-5 py-3.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#1F1C18]/18 bg-[#FCF9F2] px-4 py-2 text-xs font-medium text-[#1F1C18] hover:border-[#B83B2A] hover:text-[#B83B2A]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>导出标准 JSON 字档</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs text-[#5C554C] hover:bg-[#1F1C18]/6"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleInject}
              className="rounded-full bg-[#B83B2A] px-5 py-2 text-xs font-medium text-[#FCF9F2] shadow-sm hover:bg-[#8E2417]"
            >
              立即注入主界面体验
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
