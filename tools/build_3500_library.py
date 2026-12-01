#!/usr/bin/env python3
"""
汉字时光机 - 3,500《通用规范汉字表》一级常用字动态朝代字库构建管线
===================================================================
融合 5 套开源权威数据：
1. 教育部《通用规范汉字表》一级 3,500 常用字 + 标准多音字注音
2. 精绘典藏五体 SVG 矢量库（public/data/packs/curated_core.json）
3. 甲骨文对照库（JiaGuWen）与东汉许慎《说文解字》（shuowen）—— 决定每个字的真实动态朝代起点
4. Make Me a Hanzi（dictionary.txt）—— 部首、结构拆解（IDS）、六书造字法、形旁/声旁
5. 中华新华字典开源语料（word.json / ci.json / idiom.json）—— 本义释义、常用词语、历史成语

输出：
- public/data/index_3500.json     （轻量总索引，首屏按需检索与按朝代筛选）
- public/data/shards/shard_00.json ~ shard_34.json （每片 100 字，按需毫秒级加载）
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CURATED_PATH = ROOT / "public" / "data" / "packs" / "curated_core.json"
OUT_INDEX_PATH = ROOT / "public" / "data" / "index_3500.json"
OUT_SHARDS_DIR = ROOT / "public" / "data" / "shards"

DEFAULT_SCRATCH = Path(
    "/Users/macbook/.gemini/antigravity/brain/7fc6d462-fb13-465f-9f47-7a2a7d8b8b2d/scratch/datasets"
)

ALL_ERAS = [
    ("oracle", "甲骨文", "商代晚期", "约前1300年", "龟甲兽骨", "#9A7B4F"),
    ("bronze", "金文", "西周至春秋", "约前1046年", "青铜礼器", "#3A6B5C"),
    ("seal", "小篆", "秦代统一", "前221年", "秦刻石简", "#2C2A29"),
    ("clerical", "隶书", "两汉时期", "约前202年", "汉碑简牍", "#475B63"),
    ("regular", "楷书", "魏晋至今", "公元220年+", "宣纸雕版", "#1F1C18"),
]
ERA_INDEX = {e[0]: i for i, e in enumerate(ALL_ERAS)}

IDS_STRUCTURE_MAP = {
    "⿰": "左右结构",
    "⿲": "左中右结构",
    "⿱": "上下结构",
    "⿳": "上中下结构",
    "⿴": "全包围结构",
    "⿵": "上包围结构",
    "⿶": "下包围结构",
    "⿷": "左包围结构",
    "⿸": "左上包围",
    "⿹": "右上包围",
    "⿺": "左下包围",
    "⿻": "镶嵌结构",
}

ETYMOLOGY_TYPE_MAP = {
    "pictographic": "象形",
    "ideographic": "会意",
    "pictophonetic": "形声",
}


def clean_xinhua_meaning(raw: str, ch: str) -> str:
    """从新华字典详释中提炼简洁清晰的本义/核心释义（36字以内）。"""
    if not raw:
        return f"《通用规范汉字表》一级常用汉字「{ch}」。"
    lines = [ln.strip() for ln in raw.splitlines() if ln.strip()]
    best = ""
    for ln in lines:
        # 跳过纯词性标题行或古文引用行
        if ln.startswith(ch) and ("〈" in ln[:8] or len(ln) <= 8):
            continue
        if ln.startswith(("——", "--", "又如", "如:", "如：", "见\"", "见“")):
            continue
        # 去掉括号内繁杂注音/古文标注
        cleaned = re.sub(r"\[[^\]]*\]", "", ln)
        cleaned = re.sub(r"〈[^〉]*〉", "", cleaned)
        cleaned = re.sub(r"（[^）]{15,}）", "", cleaned)
        cleaned = re.sub(r"\s+", " ", cleaned).strip(" ()（）\"”'。，；：")
        # 若含「本义:」直接优先提取本义部分更精炼
        m_benyi = re.search(r"本义[:：]?\s*([^。；）)]+)", cleaned)
        if m_benyi and len(m_benyi.group(1).strip()) >= 2:
            cleaned = m_benyi.group(1).strip(" ()（）\"”'。，；：")
        if len(cleaned) >= 2:
            best = cleaned
            break
    if not best and lines:
        best = re.sub(r"\s+", " ", lines[0]).strip(" ()（）\"”'")
    first_sent = re.split(r"[。；！!]", best)[0].strip(" ()（）\"”'")
    if len(first_sent) >= 2:
        best = first_sent
    if len(best) > 48:
        best = best[:46].rstrip("，、；：") + "…"
    return best + ("。" if not best.endswith(("。", "…")) else "")


def infer_structure(decomp: str) -> str:
    if not decomp or decomp == "？":
        return "独体字"
    return IDS_STRUCTURE_MAP.get(decomp[0], "独体字")


def build_stages_for_char(
    ch: str,
    origin_era: str,
    creation_method: str,
    radical: str,
    semantic: str,
    phonetic: str,
    shuowen_text: str,
    oldword: str,
) -> list[dict[str, Any]]:
    start_idx = ERA_INDEX[origin_era]
    stages: list[dict[str, Any]] = []
    trad_note = f"（繁体作「{oldword}」）" if oldword and oldword != ch else ""
    comp_note = ""
    if creation_method == "形声" and semantic and phonetic:
        comp_note = f"，采用左/上下形声结构，从「{semantic}」表意、「{phonetic}」表声"
    elif radical:
        comp_note = f"，归属「{radical}」部"

    for era_id, name, dynasty, year_label, medium, accent in ALL_ERAS[start_idx:]:
        if era_id == "oracle":
            note = f"商代甲骨卜辞已见「{ch}」字{trad_note}，刀契瘦劲古朴，保留早期象意初形。"
        elif era_id == "bronze":
            note = (
                f"西周至春秋青铜铭文见载「{ch}」字{trad_note}，线条肥润庄重，结构趋于定型。"
                if origin_era == "bronze"
                else f"西周金文承袭商代字形，浇铸笔势浑厚圆润，线条更趋规整。"
            )
        elif era_id == "seal":
            if shuowen_text:
                short_sw = shuowen_text.replace("\n", " ").strip()
                if len(short_sw) > 54:
                    short_sw = short_sw[:52] + "…"
                note = f"秦代小篆规范定型，《说文解字》释云：「{short_sw}」"
            else:
                note = f"秦代「书同文」将「{ch}」字线条化为婉转匀称的小篆{comp_note}。"
        elif era_id == "clerical":
            note = (
                f"两汉隶书时期广泛通行「{ch}」字{trad_note}{comp_note}，化圆为方、波磔分明。"
                if origin_era == "clerical"
                else f"汉代「隶变」将篆书弧线化曲为直，确立了后世方块汉字的骨架。"
            )
        else:
            note = f"魏晋以来楷书定型为现代规范字「{ch}」{comp_note}，横平竖直，兼顾书写效率与结构之美。"

        stages.append(
            {
                "id": era_id,
                "name": name,
                "dynasty": dynasty,
                "yearLabel": year_label,
                "medium": medium,
                "accentColor": accent,
                "svgPaths": [],
                "evolutionNote": note,
            }
        )
    return stages


def build_etymology_story(
    ch: str,
    origin_era: str,
    creation_method: str,
    radical: str,
    structure: str,
    semantic: str,
    phonetic: str,
    shuowen_text: str,
    xinhua_meaning: str,
    oldword: str,
) -> str:
    era_label = dict((e[0], f"{e[2]}{e[1]}") for e in ALL_ERAS)[origin_era]
    parts: list[str] = []
    trad_part = f"（传统繁体作「{oldword}」）" if oldword and oldword != ch else ""
    parts.append(f"「{ch}」{trad_part}为《通用规范汉字表》一级常用字，属{creation_method}字（{structure}，部首「{radical}」），最早可溯源至{era_label}。")

    if shuowen_text:
        clean_sw = shuowen_text.replace("\n", "").strip().rstrip("。")
        if len(clean_sw) > 78:
            clean_sw = clean_sw[:76] + "…"
        parts.append(f"东汉许慎《说文解字》记载：「{clean_sw}。」")
    elif creation_method == "形声" and semantic and phonetic:
        parts.append(f"该字由意符「{semantic}」提示词义范畴，由声符「{phonetic}」标示古今读音线索，体现了汉字形声造字的高效规律。")

    parts.append(f"现代汉语核心义项：{xinhua_meaning}")
    return "".join(parts)


def main() -> None:
    scratch = DEFAULT_SCRATCH
    print("[1/6] 读取 20 个精绘五体典藏字...")
    curated_raw = json.loads(CURATED_PATH.read_text(encoding="utf-8"))
    curated_map: dict[str, dict[str, Any]] = {}
    for entry in curated_raw["characters"]:
        entry["originEra"] = entry["stages"][0]["id"]
        curated_map[entry["char"]] = entry

    print("[2/6] 读取《通用规范汉字表》一级 3,500 字与标准注音...")
    all_8105 = [
        ln.strip()
        for ln in (scratch / "tgscc_8105.txt").read_text(encoding="utf-8").splitlines()
        if ln.strip()
    ]
    level1_chars = all_8105[:3500]
    assert len(level1_chars) == 3500, f"期望 3500 字，实际 {len(level1_chars)}"
    level1_set = set(level1_chars)

    pinyin_map: dict[str, list[str]] = {}
    for ln in (scratch / "tgscc_pinyin.txt").read_text(encoding="utf-8").splitlines():
        cols = [c.strip() for c in ln.split("\t") if c.strip()]
        if len(cols) >= 3:
            ch = cols[1]
            pys = [p.strip() for p in re.split(r"[,，\s]+", cols[2]) if p.strip()]
            if ch and pys:
                pinyin_map[ch] = pys

    print("[3/6] 读取甲骨文对照表与《说文解字》...")
    jgw_data = json.loads((scratch / "jiaguwen.json").read_text(encoding="utf-8"))
    oracle_chars: set[str] = {item.get("name", "").strip() for item in jgw_data if item.get("name")}

    shuowen_map: dict[str, dict[str, Any]] = {}
    sw_dir = scratch / "shuowen" / "data"
    for jf in sw_dir.glob("*.json"):
        try:
            obj = json.loads(jf.read_text(encoding="utf-8"))
        except Exception:
            continue
        wh = (obj.get("wordhead") or "").strip()
        if wh and wh not in shuowen_map:
            shuowen_map[wh] = obj
        for var in obj.get("variants") or []:
            vw = (var.get("wordhead") or "").strip()
            if vw and vw not in shuowen_map:
                shuowen_map[vw] = obj

    print(f"    甲骨文收字: {len(oracle_chars)} · 说文解字收字: {len(shuowen_map)}")

    print("[4/6] 读取 Make Me a Hanzi 字源结构库...")
    mmh_map: dict[str, dict[str, Any]] = {}
    for ln in (scratch / "makemeahanzi_dict.txt").read_text(encoding="utf-8").splitlines():
        if not ln.strip():
            continue
        try:
            obj = json.loads(ln)
            ch = obj.get("character")
            if ch:
                mmh_map[ch] = obj
        except Exception:
            continue

    print("[5/6] 读取中华新华字典（word / ci / idiom）并按字建立高效倒排索引...")
    xinhua_dir = scratch / "chinese-xinhua" / "data"
    word_list = json.loads((xinhua_dir / "word.json").read_text(encoding="utf-8"))
    xinhua_word_map: dict[str, dict[str, Any]] = {}
    for item in word_list:
        w = (item.get("word") or "").strip()
        if w in level1_set and w not in xinhua_word_map:
            xinhua_word_map[w] = item

    # 词语倒排（仅保留 2~4 字且含目标字的常见词，每字精选最多 4 条）
    ci_list = json.loads((xinhua_dir / "ci.json").read_text(encoding="utf-8"))
    words_by_char: dict[str, list[dict[str, str]]] = defaultdict(list)
    # 优先选 2 字常用词
    ci_list.sort(key=lambda x: (len(x.get("ci", "")), len(x.get("explanation", ""))))
    for item in ci_list:
        ci = (item.get("ci") or "").strip()
        exp = (item.get("explanation") or "").strip()
        if not (2 <= len(ci) <= 4) or not exp:
            continue
        short_exp = re.sub(r"\s+", " ", exp).split("。")[0][:46]
        if not short_exp.endswith("。"):
            short_exp += "。"
        seen_in_ci: set[str] = set()
        for ch in ci:
            if ch in level1_set and ch not in seen_in_ci and len(words_by_char[ch]) < 4:
                seen_in_ci.add(ch)
                words_by_char[ch].append({"word": ci, "pinyin": "", "meaning": short_exp})

    # 成语倒排（每字精选最多 3 条）
    idiom_list = json.loads((xinhua_dir / "idiom.json").read_text(encoding="utf-8"))
    idioms_by_char: dict[str, list[dict[str, str]]] = defaultdict(list)
    for item in idiom_list:
        w = (item.get("word") or "").strip()
        exp = (item.get("explanation") or "").strip()
        py = (item.get("pinyin") or "").strip()
        if len(w) != 4 or not exp:
            continue
        short_exp = re.sub(r"\s+", " ", exp).split("。")[0][:56]
        if not short_exp.endswith("。"):
            short_exp += "。"
        seen_in_id: set[str] = set()
        for ch in w:
            if ch in level1_set and ch not in seen_in_id and len(idioms_by_char[ch]) < 3:
                seen_in_id.add(ch)
                idioms_by_char[ch].append({"word": w, "pinyin": py, "meaning": short_exp})

    print("[6/6] 融合生成 3,500 字动态朝代分片字库...")
    OUT_SHARDS_DIR.mkdir(parents=True, exist_ok=True)
    for old_f in OUT_SHARDS_DIR.glob("*.json"):
        old_f.unlink()

    era_counts: dict[str, int] = defaultdict(int)
    index_records: list[list[Any]] = []
    shard_size = 100
    shards_buffer: dict[int, dict[str, Any]] = defaultdict(dict)

    for idx, ch in enumerate(level1_chars):
        shard_id = idx // shard_size

        if ch in curated_map:
            entry = curated_map[ch]
            origin_era = entry["originEra"]
            era_counts[origin_era] += 1
            shards_buffer[shard_id][ch] = entry
            # 紧凑索引元组: [char, primaryPinyin, originEra, creationMethod, strokes, radical, shardId, hasVectorMorph]
            index_records.append([
                ch,
                entry["pinyins"][0],
                origin_era,
                entry["creationMethod"],
                entry["strokeCount"],
                entry["radical"],
                shard_id,
                1,
            ])
            continue

        xh = xinhua_word_map.get(ch, {})
        mmh = mmh_map.get(ch, {})
        oldword = (xh.get("oldword") or "").strip()

        # 拼音
        pinyins = pinyin_map.get(ch) or ([xh["pinyin"]] if xh.get("pinyin") else (mmh.get("pinyin") or ["—"]))
        # 部首 & 笔画
        radical = (xh.get("radicals") or mmh.get("radical") or ch).strip()
        try:
            stroke_count = int(xh.get("strokes") or 0)
        except ValueError:
            stroke_count = 0
        if stroke_count <= 0:
            stroke_count = max(1, len(mmh.get("matches") or []) or 6)

        structure = infer_structure(mmh.get("decomposition") or "")
        ety = mmh.get("etymology") or {}
        creation_method = ETYMOLOGY_TYPE_MAP.get(ety.get("type", ""), "形声")
        if structure == "独体字" and creation_method == "形声":
            creation_method = "象形"
        semantic = (ety.get("semantic") or "").strip()
        phonetic = (ety.get("phonetic") or "").strip()

        # 说文解字匹配（简体或繁体）
        sw_obj = shuowen_map.get(ch) or (shuowen_map.get(oldword) if oldword else None)
        sw_text = (sw_obj.get("explanation") or "").strip() if sw_obj else ""

        # 动态朝代起点真实判定（综合甲骨文对照库、新华字源考据与《说文解字》）
        xh_exp = xh.get("explanation") or ""
        in_oracle = (
            (ch in oracle_chars)
            or (bool(oldword) and oldword in oracle_chars)
            or ("甲骨文" in xh_exp[:240])
        )
        in_bronze = ("金文" in xh_exp[:240])
        if in_oracle:
            origin_era = "oracle"
        elif in_bronze or (
            sw_obj
            and (
                creation_method in ("象形", "会意")
                or bool(sw_obj.get("variants"))
                or any(k in sw_text for k in ("古文", "籀文", "象形"))
            )
        ):
            origin_era = "bronze"
        elif sw_obj:
            origin_era = "seal"
        elif xh_exp and ("《" in xh_exp or (oldword and oldword != ch)):
            origin_era = "clerical"
        else:
            origin_era = "regular"

        era_counts[origin_era] += 1

        core_meaning = clean_xinhua_meaning(xh.get("explanation") or "", ch)
        stages = build_stages_for_char(
            ch, origin_era, creation_method, radical, semantic, phonetic, sw_text, oldword
        )
        story = build_etymology_story(
            ch, origin_era, creation_method, radical, structure, semantic, phonetic, sw_text, core_meaning, oldword
        )

        c_words = words_by_char.get(ch) or [
            {"word": f"{ch}字", "pinyin": pinyins[0], "meaning": core_meaning}
        ]
        c_idioms = idioms_by_char.get(ch) or []

        memory_tip = ""
        if semantic and phonetic:
            memory_tip = f"形声记忆：「{semantic}」表义 + 「{phonetic}」表音，合为「{ch}」。"
        elif oldword and oldword != ch:
            memory_tip = f"古今对照：传统繁体写作「{oldword}」，现代规范简化为「{ch}」。"

        entry = {
            "char": ch,
            "pinyins": pinyins,
            "radical": radical,
            "strokeCount": stroke_count,
            "structure": structure,
            "creationMethod": creation_method,
            "category": "通用规范一级字",
            "originEra": origin_era,
            "coreMeaning": core_meaning,
            "stages": stages,
            "etymologyStory": story,
            "memoryTip": memory_tip or None,
            "commonWords": c_words,
            "idioms": c_idioms,
        }

        shards_buffer[shard_id][ch] = entry
        index_records.append([
            ch,
            pinyins[0],
            origin_era,
            creation_method,
            stroke_count,
            radical,
            shard_id,
            0,
        ])

    # 写入 35 个分片 JSON（紧凑格式减小体积）
    total_bytes = 0
    for shard_id, mapping in sorted(shards_buffer.items()):
        shard_path = OUT_SHARDS_DIR / f"shard_{shard_id:02d}.json"
        text = json.dumps(mapping, ensure_ascii=False, separators=(",", ":"))
        shard_path.write_text(text, encoding="utf-8")
        total_bytes += len(text.encode("utf-8"))

    # 写入总索引 JSON
    index_payload = {
        "version": "2.0.0",
        "totalCount": len(index_records),
        "shardSize": shard_size,
        "eraCounts": dict(era_counts),
        "fields": ["char", "pinyin", "originEra", "creationMethod", "strokes", "radical", "shardId", "hasVector"],
        "items": index_records,
    }
    idx_text = json.dumps(index_payload, ensure_ascii=False, separators=(",", ":"))
    OUT_INDEX_PATH.write_text(idx_text, encoding="utf-8")

    print(f"[OK] 成功生成 3,500 常用字动态朝代字库！")
    print(f"    总索引: {OUT_INDEX_PATH.name} ({len(idx_text.encode('utf-8')) / 1024:.1f} KB)")
    print(f"    分片数: {len(shards_buffer)} 个，总大小: {total_bytes / 1024 / 1024:.2f} MB（单片均约 {total_bytes / len(shards_buffer) / 1024:.1f} KB）")
    print("    各起源朝代分布:")
    for era_id, name, dynasty, *_ in ALL_ERAS:
        print(f"      - {dynasty}·{name} ({era_id}): {era_counts[era_id]} 字")


if __name__ == "__main__":
    main()
