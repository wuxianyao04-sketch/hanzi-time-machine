import { useEffect, useRef, useState } from 'react';
import { Download, Sparkles, X } from 'lucide-react';
import type { CharacterEntry } from '../types/hanzi';

interface BookmarkExportModalProps {
  isOpen: boolean;
  entry: CharacterEntry;
  onClose: () => void;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const ch of text) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function BookmarkExportModal({ isOpen, entry, onClose }: BookmarkExportModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 1220;
    canvas.width = W;
    canvas.height = H;

    // 宣纸底色与柔和光晕
    ctx.fillStyle = '#F7F3EB';
    ctx.fillRect(0, 0, W, H);

    const grad = ctx.createRadialGradient(W * 0.5, 340, 40, W * 0.5, 340, 420);
    grad.addColorStop(0, 'rgba(197, 155, 67, 0.14)');
    grad.addColorStop(1, 'rgba(247, 243, 235, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 博物馆双层细线外框
    ctx.strokeStyle = 'rgba(31, 28, 24, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, W - 64, H - 64);

    ctx.strokeStyle = 'rgba(184, 59, 42, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(44, 44, W - 88, H - 88);

    // 顶部品牌落款
    ctx.fillStyle = '#8A8175';
    ctx.font = '500 22px "Noto Serif SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText('汉 字 时 光 机 · 博 物 馆 藏 书 票', W / 2, 102);

    // 顶部细线分隔
    ctx.strokeStyle = 'rgba(31, 28, 24, 0.14)';
    ctx.beginPath();
    ctx.moveTo(110, 128);
    ctx.lineTo(W - 110, 128);
    ctx.stroke();

    // 中央米字格 + 楷书大字
    const boxSize = 270;
    const bx = (W - boxSize) / 2;
    const by = 174;
    ctx.fillStyle = '#FCF9F2';
    ctx.fillRect(bx, by, boxSize, boxSize);
    ctx.strokeStyle = 'rgba(184, 59, 42, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, boxSize, boxSize);

    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(184, 59, 42, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bx + boxSize / 2, by);
    ctx.lineTo(bx + boxSize / 2, by + boxSize);
    ctx.moveTo(bx, by + boxSize / 2);
    ctx.lineTo(bx + boxSize, by + boxSize / 2);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + boxSize, by + boxSize);
    ctx.moveTo(bx + boxSize, by);
    ctx.lineTo(bx, by + boxSize);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#1F1C18';
    ctx.font = '700 184px "Noto Serif SC", "Songti SC", "KaiTi", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(entry.char, W / 2, by + boxSize / 2 + 8);

    // 朱砂造字法印章
    ctx.fillStyle = '#B83B2A';
    ctx.fillRect(bx + boxSize + 24, by + 10, 44, 112);
    ctx.fillStyle = '#FCF9F2';
    ctx.font = '700 22px "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const stampText = `${entry.creationMethod}字`;
    stampText.split('').forEach((c, i) => {
      ctx.fillText(c, bx + boxSize + 46, by + 32 + i * 32);
    });

    // 拼音与结构参数
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#B83B2A';
    ctx.font = '700 40px "Noto Serif SC", Georgia, serif';
    ctx.fillText(entry.pinyins.join(' / '), W / 2, 504);

    ctx.fillStyle = '#5C554C';
    ctx.font = '400 22px "Noto Serif SC", serif';
    ctx.fillText(
      `部首：${entry.radical || '—'}   ·   ${entry.strokeCount > 0 ? `${entry.strokeCount} 画` : '标准笔顺'}   ·   ${entry.structure}`,
      W / 2,
      548
    );

    // 动态朝代演变微缩展列（适配 2~5 朝代矢量）
    const stages = entry.stages ?? [];
    const hasVectors = stages.length >= 2 && stages.every((s) => s.svgPaths.length > 0);
    if (hasVectors) {
      ctx.fillStyle = '#8A8175';
      ctx.font = '500 20px "Noto Serif SC", serif';
      ctx.fillText('— 字 形 演 变 脉 络 —', W / 2, 608);

      const count = stages.length;
      const cellW = 112;
      const gap = 14;
      const startX = (W - (cellW * count + gap * (count - 1))) / 2;
      const rowY = 636;

      stages.forEach((st, idx) => {
        const cx = startX + idx * (cellW + gap);
        ctx.fillStyle = '#FCF9F2';
        ctx.fillRect(cx, rowY, cellW, cellW);
        ctx.strokeStyle = 'rgba(31, 28, 24, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx, rowY, cellW, cellW);

        ctx.save();
        ctx.translate(cx + 12, rowY + 12);
        const scale = (cellW - 24) / 200;
        ctx.scale(scale, scale);
        ctx.fillStyle = st.accentColor;
        for (const d of st.svgPaths) {
          try {
            ctx.fill(new Path2D(d));
          } catch {
            // 忽略异常路径
          }
        }
        ctx.restore();

        ctx.fillStyle = '#5C554C';
        ctx.font = '600 20px "Noto Serif SC", serif';
        ctx.fillText(st.name, cx + cellW / 2, rowY + cellW + 30);
      });
    }

    // 本义与典故节选
    const textStartY = hasVectors ? 830 : 640;
    ctx.fillStyle = '#1F1C18';
    ctx.font = '600 26px "Noto Serif SC", serif';
    const meaningLines = wrapLines(ctx, `【本义】${entry.coreMeaning}`, W - 150);
    meaningLines.slice(0, 2).forEach((line, i) => {
      ctx.fillText(line, W / 2, textStartY + i * 40);
    });

    // 古诗词名句卡片
    if (entry.culturalQuote) {
      const qY = textStartY + 115;
      ctx.fillStyle = 'rgba(239, 232, 218, 0.75)';
      ctx.fillRect(76, qY - 46, W - 152, 128);
      ctx.fillStyle = '#B83B2A';
      ctx.fillRect(76, qY - 46, 6, 128);

      ctx.fillStyle = '#1F1C18';
      ctx.font = '600 28px "Noto Serif SC", serif';
      ctx.fillText(`“${entry.culturalQuote.text}”`, W / 2, qY + 6);

      ctx.fillStyle = '#7A7165';
      ctx.font = '400 21px "Noto Serif SC", serif';
      ctx.fillText(`—— ${entry.culturalQuote.source}`, W / 2, qY + 52);
    }

    // 底部印记
    ctx.fillStyle = '#8A8175';
    ctx.font = '400 18px "Noto Serif SC", serif';
    ctx.fillText('HANZI TIME MACHINE · 跨越三千年的数字人文字源展陈', W / 2, H - 72);

    setDataUrl(canvas.toDataURL('image/png'));
  }, [isOpen, entry]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `汉字时光藏书票_${entry.char}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1C18]/50 p-4 backdrop-blur-xs">
      <div className="museum-card xuan-paper-surface flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1F1C18]/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#B83B2A]" />
            <h2 className="font-serif-sc text-base font-bold text-[#1F1C18]">
              文创衍生 · 「{entry.char}」字时光藏书票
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

        <div className="subtle-scroll flex flex-1 justify-center overflow-y-auto bg-[#EFE8DA]/60 p-4">
          <canvas ref={canvasRef} className="hidden" />
          {dataUrl && (
            <img
              src={dataUrl}
              alt={`汉字「${entry.char}」时光藏书票预览`}
              className="max-h-[64vh] w-auto rounded-xl border border-[#1F1C18]/15 shadow-lg"
            />
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#1F1C18]/10 px-5 py-3.5">
          <span className="text-[11px] text-[#8A8175]">720×1220 高清 PNG · 适配手机壁纸与文创打印</span>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#B83B2A] px-4 py-2 text-xs font-medium text-[#FCF9F2] shadow-sm hover:bg-[#8E2417]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>下载藏书票</span>
          </button>
        </div>
      </div>
    </div>
  );
}
