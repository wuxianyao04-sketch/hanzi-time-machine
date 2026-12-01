#!/usr/bin/env python3
"""
汉字时光机 - 开源古文字字体批量转标准化五体 SVG 管线脚本模板
=============================================================
用途：
    后期需要从 20 个精选字快速扩展至 3,500 个《通用规范汉字表》一级汉字时，
    只需准备 5 套免费商用/开源 TTF/OTF 字体（甲骨文、金文、小篆、隶书、楷书），
    即可利用本脚本一键批量提取标准化 viewBox="0 0 200 200" 的 SVG 闭合路径，
    并自动输出符合 public/data/schema.json 规范的扩展字包！

安装可选依赖（通过 uv 隔离安装，零污染系统 Python）：
    uv sync --project tools --extra font-extract

示例运行：
    uv run --project tools --extra font-extract tools/font_to_svg_template.py \
      --chars "春夏秋冬风云雷电" \
      --oracle fonts/oracle.ttf \
      --bronze fonts/bronze.ttf \
      --seal fonts/seal.ttf \
      --clerical fonts/clerical.ttf \
      --regular fonts/regular.ttf \
      --out public/data/packs/custom_pack.json
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def extract_glyph_svg_paths(font_path: Path, char: str, canvas_size: float = 200.0, padding: float = 20.0) -> list[str]:
    """从 TTF/OTF 字体提取单个汉字并归一化到 200x200 坐标系。"""
    try:
        from fontTools.pens.boundsPen import BoundsPen
        from fontTools.pens.svgPathPen import SVGPathPen
        from fontTools.pens.transformPen import TransformPen
        from fontTools.ttLib import TTFont
    except ImportError as exc:
        raise RuntimeError(
            "缺少 fonttools 依赖，请先运行: uv sync --project tools --extra font-extract"
        ) from exc

    font = TTFont(str(font_path))
    cmap = font.getBestCmap()
    glyph_name = cmap.get(ord(char)) if cmap else None
    if not glyph_name:
        return []

    glyph_set = font.getGlyphSet()
    glyph = glyph_set[glyph_name]

    bounds_pen = BoundsPen(glyph_set)
    glyph.draw(bounds_pen)
    if not bounds_pen.bounds:
        return []

    x_min, y_min, x_max, y_max = bounds_pen.bounds
    width = max(x_max - x_min, 1.0)
    height = max(y_max - y_min, 1.0)

    target = canvas_size - 2 * padding
    scale = min(target / width, target / height)

    tx = (canvas_size - width * scale) / 2.0 - x_min * scale
    ty = (canvas_size - height * scale) / 2.0 + y_max * scale

    # 字体坐标 Y 轴向上，SVG Y 轴向下，因此对 Y 取反
    svg_pen = SVGPathPen(glyph_set)
    t_pen = TransformPen(svg_pen, (scale, 0, 0, -scale, tx, ty))
    glyph.draw(t_pen)

    full_path = svg_pen.getCommands().strip()
    if not full_path:
        return []

    # 按独立闭合子轮廓拆分，方便 Flubber 进行笔画级拓扑插值
    contours = [seg.strip() for seg in full_path.replace("Z", "Z|").split("|") if seg.strip()]
    return contours or [full_path]


def build_pack(chars: str, font_map: dict[str, Path], pack_id: str, title: str) -> dict[str, Any]:
    era_meta = [
        ("oracle", "甲骨文", "商代晚期", "约前1300年", "龟甲兽骨", "#9A7B4F"),
        ("bronze", "金文", "西周至春秋", "约前1046年", "青铜礼器", "#3A6B5C"),
        ("seal", "小篆", "秦代统一", "前221年", "秦刻石简", "#2C2A29"),
        ("clerical", "隶书", "两汉时期", "约前202年", "汉碑简牍", "#475B63"),
        ("regular", "楷书", "魏晋至今", "公元220年+", "宣纸雕版", "#1F1C18"),
    ]

    entries = []
    for ch in chars:
        stages = []
        for era_id, name, dynasty, year_label, medium, accent in era_meta:
            paths = extract_glyph_svg_paths(font_map[era_id], ch)
            stages.append(
                {
                    "id": era_id,
                    "name": name,
                    "dynasty": dynasty,
                    "yearLabel": year_label,
                    "medium": medium,
                    "accentColor": accent,
                    "svgPaths": paths,
                    "evolutionNote": f"待补充「{ch}」字{name}阶段字形演变说明（可配合 AI 批量生成脚本自动补齐）。",
                }
            )
        entries.append(
            {
                "char": ch,
                "pinyins": [""],
                "radical": "",
                "strokeCount": 1,
                "structure": "待补齐",
                "creationMethod": "象形",
                "category": "扩展字包",
                "coreMeaning": f"待补充「{ch}」字本义。",
                "stages": stages,
                "etymologyStory": f"待补充「{ch}」字字源典故（建议接入 chinese-xinhua 或大模型批处理填充）。",
                "commonWords": [{"word": ch, "pinyin": "", "meaning": "待补齐"}],
                "idioms": [{"word": ch, "pinyin": "", "meaning": "待补齐"}],
            }
        )

    return {
        "packId": pack_id,
        "title": title,
        "version": "1.0.0",
        "characters": entries,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="从五体古文字 TTF/OTF 字体批量提取标准化 SVG 字包")
    parser.add_argument("--chars", required=True, help="需要提取的汉字字符串，如 '春夏秋冬'")
    parser.add_argument("--oracle", required=True, type=Path, help="甲骨文字体路径 (.ttf/.otf)")
    parser.add_argument("--bronze", required=True, type=Path, help="金文字体路径 (.ttf/.otf)")
    parser.add_argument("--seal", required=True, type=Path, help="小篆字体路径 (.ttf/.otf)")
    parser.add_argument("--clerical", required=True, type=Path, help="隶书字体路径 (.ttf/.otf)")
    parser.add_argument("--regular", required=True, type=Path, help="楷书字体路径 (.ttf/.otf)")
    parser.add_argument("--pack-id", default="custom_pack", help="字包唯一 ID")
    parser.add_argument("--title", default="扩展汉字包", help="字包中文标题")
    parser.add_argument("--out", required=True, type=Path, help="输出 JSON 文件路径")
    args = parser.parse_args()

    font_map = {
        "oracle": args.oracle,
        "bronze": args.bronze,
        "seal": args.seal,
        "clerical": args.clerical,
        "regular": args.regular,
    }

    pack = build_pack(args.chars, font_map, args.pack_id, args.title)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(pack, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[OK] 已生成扩展字包: {args.out}（共 {len(pack['characters'])} 字）")


if __name__ == "__main__":
    main()
