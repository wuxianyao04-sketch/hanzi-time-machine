import { useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, Sparkles, X, XCircle } from 'lucide-react';
import type { AiConfig } from '../types/hanzi';
import { testAiConnection } from '../services/aiService';

interface AiSettingsModalProps {
  isOpen: boolean;
  config: AiConfig;
  onClose: () => void;
  onSave: (next: AiConfig) => void;
}

const PRESETS = [
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  {
    label: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
  },
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
];

export function AiSettingsModal({ isOpen, config, onClose, onSave }: AiSettingsModalProps) {
  const [draft, setDraft] = useState<AiConfig>(config);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  if (!isOpen) return null;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testAiConnection(draft);
    setTestResult(res);
    setTesting(false);
  };

  const handleSave = () => {
    onSave(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1C18]/45 p-4 backdrop-blur-xs">
      <div className="museum-card xuan-paper-surface w-full max-w-lg rounded-2xl p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#1F1C18]/10 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#3A6B5C]" />
            <h2 className="font-serif-sc text-lg font-bold text-[#1F1C18]">
              L3 可选 AI 字源引擎配置
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-[#8A8175] hover:bg-[#1F1C18]/8 hover:text-[#1F1C18]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-[#5C554C]">
          内置 20 个典藏字与 9,500+ 汉字笔顺/拼音无需任何 API Key 即可使用。启用 L3 AI 引擎后，输入任意生僻字或团队姓氏，系统将实时生成深度字源演变、历史典故与高频词组并自动本地缓存。密钥仅保存在当前浏览器 <code className="rounded bg-[#1F1C18]/8 px-1">localStorage</code> 中。
        </p>

        <div className="space-y-3.5">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#1F1C18]/12 bg-[#FCF9F2] px-4 py-3">
            <div>
              <div className="text-sm font-medium text-[#1F1C18]">启用 AI 实时字源解析</div>
              <div className="text-[11px] text-[#8A8175]">搜索非典藏汉字时自动或按需补全深度典故</div>
            </div>
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              className="h-4 w-4 accent-[#3A6B5C]"
            />
          </label>

          {/* 快捷预设 */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-[#8A8175]">快捷预设：</span>
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() =>
                  setDraft({ ...draft, baseUrl: p.baseUrl, model: p.model, enabled: true })
                }
                className="rounded-full border border-[#1F1C18]/15 bg-[#FCF9F2] px-2.5 py-0.5 text-xs text-[#5C554C] hover:border-[#3A6B5C] hover:text-[#3A6B5C]"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C554C]">
              API Base URL（OpenAI 兼容端点）
            </label>
            <input
              type="url"
              value={draft.baseUrl}
              onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
              placeholder="https://api.deepseek.com/v1"
              className="w-full rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-3 py-2 text-sm text-[#1F1C18] focus:border-[#3A6B5C] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-[#5C554C]">
              <KeyRound className="h-3.5 w-3.5" />
              <span>API Key</span>
            </label>
            <input
              type="password"
              value={draft.apiKey}
              onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
              placeholder="sk-..."
              className="w-full rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-3 py-2 text-sm text-[#1F1C18] focus:border-[#3A6B5C] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C554C]">模型名称</label>
            <input
              type="text"
              value={draft.model}
              onChange={(e) => setDraft({ ...draft, model: e.target.value })}
              placeholder="deepseek-chat / qwen-plus / gpt-4o-mini"
              className="w-full rounded-lg border border-[#1F1C18]/15 bg-[#FCF9F2] px-3 py-2 text-sm text-[#1F1C18] focus:border-[#3A6B5C] focus:outline-none"
            />
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                testResult.ok
                  ? 'border-[#3A6B5C]/30 bg-[#3A6B5C]/10 text-[#234A3D]'
                  : 'border-[#B83B2A]/30 bg-[#B83B2A]/10 text-[#8E2417]'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#1F1C18]/10 pt-4">
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#1F1C18]/18 bg-[#FCF9F2] px-4 py-2 text-xs font-medium text-[#1F1C18] hover:border-[#3A6B5C] hover:text-[#3A6B5C] disabled:opacity-50"
          >
            {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>测试连接</span>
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
              onClick={handleSave}
              className="rounded-full bg-[#1F1C18] px-5 py-2 text-xs font-medium text-[#FCF9F2] hover:bg-[#3A6B5C]"
            >
              保存配置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
