#!/usr/bin/env python3
"""
汉字时光机 - 字库数据完整性与 SVG 路径合法性校验脚本
运行方式：
    uv run --project tools tools/validate_data.py
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"
INDEX_PATH = DATA_DIR / "index.json"

REQUIRED_ERAS = ["oracle", "bronze", "seal", "clerical", "regular"]
REQUIRED_CHAR_FIELDS = {
    "char",
    "pinyins",
    "radical",
    "strokeCount",
    "structure",
    "creationMethod",
    "category",
    "coreMeaning",
    "stages",
    "etymologyStory",
    "commonWords",
    "idioms",
}
SVG_CMD_RE = re.compile(r"^\s*[Mm]")


def validate() -> int:
    errors: list[str] = []

    if not INDEX_PATH.exists():
        print(f"[ERROR] 缺少索引文件: {INDEX_PATH}")
        return 1

    index_data = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    packs = index_data.get("packs", [])
    if not packs:
        errors.append("index.json 中 packs 为空")

    total_chars = 0
    seen_chars: set[str] = set()

    for pack_meta in packs:
        rel_path = pack_meta["path"].lstrip("/")
        pack_file = ROOT / "public" / rel_path
        if not pack_file.exists():
            errors.append(f"字包文件不存在: {pack_file}")
            continue

        pack_data = json.loads(pack_file.read_text(encoding="utf-8"))
        chars = pack_data.get("characters", [])
        indexed_chars = {item["char"] for item in pack_meta.get("characters", [])}
        actual_chars = {item.get("char") for item in chars}

        missing_in_pack = indexed_chars - actual_chars
        extra_in_pack = actual_chars - indexed_chars
        if missing_in_pack:
            errors.append(f"{pack_file.name}: 索引中存在但字包缺少汉字 {missing_in_pack}")
        if extra_in_pack:
            errors.append(f"{pack_file.name}: 字包中存在但索引未登记汉字 {extra_in_pack}")

        for entry in chars:
            ch = entry.get("char", "?")
            total_chars += 1
            if ch in seen_chars:
                errors.append(f"重复收录汉字: {ch}")
            seen_chars.add(ch)

            missing_fields = REQUIRED_CHAR_FIELDS - set(entry.keys())
            if missing_fields:
                errors.append(f"汉字「{ch}」缺少字段: {sorted(missing_fields)}")

            stages = entry.get("stages", [])
            stage_ids = [s.get("id") for s in stages]
            if stage_ids != REQUIRED_ERAS:
                errors.append(
                    f"汉字「{ch}」五体顺序或数量不合规: 期望 {REQUIRED_ERAS}, 实际 {stage_ids}"
                )

            for stage in stages:
                paths = stage.get("svgPaths", [])
                if not paths:
                    errors.append(f"汉字「{ch}」的 {stage.get('id')} 缺少 svgPaths")
                for idx, d in enumerate(paths):
                    if not isinstance(d, str) or not SVG_CMD_RE.match(d):
                        errors.append(
                            f"汉字「{ch}」的 {stage.get('id')} 第 {idx} 条 SVG 路径不是合法 M 命令: {d!r}"
                        )
                    if "NaN" in d or "Infinity" in d:
                        errors.append(f"汉字「{ch}」的 {stage.get('id')} 路径包含非法数值")

            if not entry.get("commonWords"):
                errors.append(f"汉字「{ch}」缺少 commonWords")
            if not entry.get("idioms"):
                errors.append(f"汉字「{ch}」缺少 idioms")

    if errors:
        print(f"[FAILED] 校验未通过，共发现 {len(errors)} 个问题：")
        for err in errors:
            print(f"  - {err}")
        return 1

    # 同时校验 3,500 常用字动态朝代分片字库
    idx_3500_path = DATA_DIR / "index_3500.json"
    shards_dir = DATA_DIR / "shards"
    if idx_3500_path.exists():
        idx_3500 = json.loads(idx_3500_path.read_text(encoding="utf-8"))
        items = idx_3500.get("items", [])
        shard_cache: dict[int, dict] = {}
        for row in items:
            ch, _py, origin_era, _method, _strokes, _rad, shard_id, _has_vec = row
            if origin_era not in REQUIRED_ERAS:
                errors.append(f"3500字索引中「{ch}」非法 originEra: {origin_era}")
                continue
            if shard_id not in shard_cache:
                sp = shards_dir / f"shard_{shard_id:02d}.json"
                if not sp.exists():
                    errors.append(f"缺少分片文件: {sp.name}")
                    shard_cache[shard_id] = {}
                else:
                    shard_cache[shard_id] = json.loads(sp.read_text(encoding="utf-8"))
            entry = shard_cache[shard_id].get(ch)
            if not entry:
                errors.append(f"分片 shard_{shard_id:02d}.json 缺少汉字「{ch}」")
                continue
            stages = entry.get("stages", [])
            expected_eras = REQUIRED_ERAS[REQUIRED_ERAS.index(origin_era):]
            if [s.get("id") for s in stages] != expected_eras:
                errors.append(f"汉字「{ch}」动态朝代序列不符: 期望 {expected_eras}, 实际 {[s.get('id') for s in stages]}")

        if errors:
            print(f"[FAILED] 3,500 字分片校验发现 {len(errors)} 个问题：")
            for err in errors[:20]:
                print(f"  - {err}")
            return 1

        print(
            f"[OK] 字库校验全部通过！精绘五体典藏 {total_chars} 字（{total_chars * 5} 套矢量） + 3,500 常用字动态朝代分片库（共 {len(items)} 字，{len(shard_cache)} 个分片）。"
        )
        return 0

    print(f"[OK] 字库校验通过！共 {len(packs)} 个字包，{total_chars} 个典藏汉字（{total_chars * 5} 套五体 SVG 矢量轮廓）。")
    return 0


if __name__ == "__main__":
    sys.exit(validate())
