#!/usr/bin/env python3
"""
汉字时光机 - 精选典藏核心字库生成器
将二十个经典汉字的五体（甲骨文、金文、小篆、隶书、楷书）骨架笔画，
结合各朝代笔意特征（甲骨契刻瘦劲、金文浑厚肥润、小篆婉转匀称、隶书蚕头燕尾、楷书端庄法度），
转换为统一 viewBox="0 0 200 200" 的无孔闭合 SVG 轮廓路径（100% 兼容 Flubber 拓扑插值）。
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Callable

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "public" / "data" / "packs" / "curated_core.json"

Point = tuple[float, float]


def sample_quad(p0: Point, p1: Point, p2: Point, steps: int = 12) -> list[Point]:
    pts: list[Point] = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0]
        y = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1]
        pts.append((x, y))
    return pts


def sample_cubic(p0: Point, p1: Point, p2: Point, p3: Point, steps: int = 14) -> list[Point]:
    pts: list[Point] = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = (
            mt**3 * p0[0]
            + 3 * mt**2 * t * p1[0]
            + 3 * mt * t**2 * p2[0]
            + t**3 * p3[0]
        )
        y = (
            mt**3 * p0[1]
            + 3 * mt**2 * t * p1[1]
            + 3 * mt * t**2 * p2[1]
            + t**3 * p3[1]
        )
        pts.append((x, y))
    return pts


def sample_polyline(points: list[Point], seg_steps: int = 6) -> list[Point]:
    if len(points) < 2:
        return points
    out: list[Point] = []
    for i in range(len(points) - 1):
        x0, y0 = points[i]
        x1, y1 = points[i + 1]
        for s in range(seg_steps):
            t = s / seg_steps
            out.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
    out.append(points[-1])
    return out


def sample_arc(cx: float, cy: float, rx: float, ry: float, a0_deg: float, a1_deg: float, steps: int = 14) -> list[Point]:
    pts: list[Point] = []
    for i in range(steps + 1):
        ang = math.radians(a0_deg + (a1_deg - a0_deg) * (i / steps))
        pts.append((cx + math.cos(ang) * rx, cy + math.sin(ang) * ry))
    return pts


def pts_to_path(pts: list[Point]) -> str:
    if not pts:
        return "M 100 100 L 105 100 L 105 105 Z"
    parts = [f"M {pts[0][0]:.1f} {pts[0][1]:.1f}"]
    for x, y in pts[1:]:
        parts.append(f"L {x:.1f} {y:.1f}")
    parts.append("Z")
    return " ".join(parts)


def blob(cx: float, cy: float, rx: float, ry: float, rot_deg: float = 0.0, steps: int = 12) -> str:
    rot = math.radians(rot_deg)
    cr, sr = math.cos(rot), math.sin(rot)
    pts: list[Point] = []
    for i in range(steps):
        ang = 2 * math.pi * i / steps
        lx = math.cos(ang) * rx
        ly = math.sin(ang) * ry
        pts.append((cx + lx * cr - ly * sr, cy + lx * sr + ly * cr))
    return pts_to_path(pts)


def stroke_to_contour(
    centerline: list[Point],
    width: float = 9.0,
    profile: Callable[[float], float] | None = None,
) -> str:
    """将中心线转化为平滑、无孔、非自交的毛笔闭合轮廓 SVG Path。"""
    # 去重过近点
    cleaned: list[Point] = [centerline[0]]
    for pt in centerline[1:]:
        dx = pt[0] - cleaned[-1][0]
        dy = pt[1] - cleaned[-1][1]
        if math.hypot(dx, dy) > 0.6:
            cleaned.append(pt)
    if len(cleaned) < 2:
        x, y = cleaned[0]
        return blob(x, y, width * 0.55, width * 0.55)

    n = len(cleaned)
    left: list[Point] = []
    right: list[Point] = []
    normals: list[Point] = []

    for i in range(n):
        if i == 0:
            tx = cleaned[1][0] - cleaned[0][0]
            ty = cleaned[1][1] - cleaned[0][1]
        elif i == n - 1:
            tx = cleaned[-1][0] - cleaned[-2][0]
            ty = cleaned[-1][1] - cleaned[-2][1]
        else:
            tx = cleaned[i + 1][0] - cleaned[i - 1][0]
            ty = cleaned[i + 1][1] - cleaned[i - 1][1]
        length = math.hypot(tx, ty) or 1.0
        nx, ny = -ty / length, tx / length
        normals.append((nx, ny))

    for i, (x, y) in enumerate(cleaned):
        t = i / (n - 1)
        scale = profile(t) if profile else 1.0
        r = max(1.4, (width * 0.5) * scale)
        nx, ny = normals[i]
        left.append((x + nx * r, y + ny * r))
        right.append((x - nx * r, y - ny * r))

    # 起点与终点平滑端帽
    t0x = cleaned[1][0] - cleaned[0][0]
    t0y = cleaned[1][1] - cleaned[0][1]
    l0 = math.hypot(t0x, t0y) or 1.0
    r0 = max(1.4, (width * 0.5) * (profile(0.0) if profile else 1.0))
    start_tip = (cleaned[0][0] - (t0x / l0) * r0 * 0.65, cleaned[0][1] - (t0y / l0) * r0 * 0.65)

    t1x = cleaned[-1][0] - cleaned[-2][0]
    t1y = cleaned[-1][1] - cleaned[-2][1]
    l1 = math.hypot(t1x, t1y) or 1.0
    r1 = max(1.4, (width * 0.5) * (profile(1.0) if profile else 1.0))
    end_tip = (cleaned[-1][0] + (t1x / l1) * r1 * 0.65, cleaned[-1][1] + (t1y / l1) * r1 * 0.65)

    contour = [start_tip] + left + [end_tip] + list(reversed(right))
    return pts_to_path(contour)


# 各朝代笔意宽度曲线
PROFILES: dict[str, tuple[float, Callable[[float], float]]] = {
    # 甲骨文：契刻刀锋，两头锐利，中段瘦劲
    "oracle": (7.4, lambda t: 0.45 + 0.65 * math.sin(math.pi * t) ** 0.55),
    # 金文：青铜铸造，浑厚圆润，局部肥厚
    "bronze": (11.2, lambda t: 0.85 + 0.30 * math.sin(math.pi * t)),
    # 小篆：玉箸体，线条均匀婉转
    "seal": (8.4, lambda t: 0.92 + 0.12 * math.sin(math.pi * t)),
    # 隶书：蚕头燕尾，起笔重、收笔扬
    "clerical": (10.2, lambda t: 1.05 - 0.12 * math.sin(math.pi * t) + 0.25 * (t**2)),
    # 楷书：藏锋起笔、中段挺拔、收笔顿挫
    "regular": (9.8, lambda t: 1.08 - 0.18 * math.sin(math.pi * t) + 0.08 * t),
}


def s_line(era: str, pts: list[Point], w_mul: float = 1.0) -> str:
    base_w, prof = PROFILES[era]
    return stroke_to_contour(sample_polyline(pts), base_w * w_mul, prof)


def s_quad(era: str, p0: Point, p1: Point, p2: Point, w_mul: float = 1.0) -> str:
    base_w, prof = PROFILES[era]
    return stroke_to_contour(sample_quad(p0, p1, p2), base_w * w_mul, prof)


def s_cubic(era: str, p0: Point, p1: Point, p2: Point, p3: Point, w_mul: float = 1.0) -> str:
    base_w, prof = PROFILES[era]
    return stroke_to_contour(sample_cubic(p0, p1, p2, p3), base_w * w_mul, prof)


def s_arc(era: str, cx: float, cy: float, rx: float, ry: float, a0: float, a1: float, w_mul: float = 1.0) -> str:
    base_w, prof = PROFILES[era]
    return stroke_to_contour(sample_arc(cx, cy, rx, ry, a0, a1), base_w * w_mul, prof)


def s_ring(era: str, cx: float, cy: float, rx: float, ry: float, w_mul: float = 1.0) -> list[str]:
    """用左右两段无缝闭合弧构成完整圆环，避免中空路径影响 Flubber 拓扑插值。"""
    return [
        s_arc(era, cx, cy, rx, ry, -95, 95, w_mul),
        s_arc(era, cx, cy, rx, ry, 85, 275, w_mul),
    ]


def s_box(era: str, x0: float, y0: float, x1: float, y1: float, w_mul: float = 1.0) -> list[str]:
    return [
        s_line(era, [(x0, y0), (x0, y1)], w_mul),
        s_line(era, [(x0, y0), (x1, y0)], w_mul),
        s_line(era, [(x1, y0), (x1, y1)], w_mul),
        s_line(era, [(x0, y1), (x1, y1)], w_mul),
    ]


ERA_TEMPLATE = [
    ("oracle", "甲骨文", "商代晚期", "约前1300年", "龟甲兽骨", "#9A7B4F"),
    ("bronze", "金文", "西周至春秋", "约前1046年", "青铜礼器", "#3A6B5C"),
    ("seal", "小篆", "秦代统一", "前221年", "秦刻石简", "#2C2A29"),
    ("clerical", "隶书", "两汉时期", "约前202年", "汉碑简牍", "#475B63"),
    ("regular", "楷书", "魏晋至今", "公元220年+", "宣纸雕版", "#1F1C18"),
]


def make_stages(paths_by_era: dict[str, list[str]], notes_by_era: dict[str, str]) -> list[dict]:
    stages = []
    for era_id, name, dynasty, year_label, medium, accent in ERA_TEMPLATE:
        stages.append(
            {
                "id": era_id,
                "name": name,
                "dynasty": dynasty,
                "yearLabel": year_label,
                "medium": medium,
                "accentColor": accent,
                "svgPaths": paths_by_era[era_id],
                "evolutionNote": notes_by_era[era_id],
            }
        )
    return stages


def build_characters() -> list[dict]:
    chars: list[dict] = []

    # 1. 日
    chars.append({
        "char": "日",
        "pinyins": ["rì"],
        "radical": "日",
        "strokeCount": 4,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "天文自然",
        "coreMeaning": "象太阳圆满之形，中央一点象征炽热光辉。",
        "etymologyStory": "《说文解字》云：「日，实也，太阳之精不亏。」商代甲骨文中，「日」字像一轮光芒四射的太阳，外围近似圆形或多边形，中间一点（或短横）既区别于「口」字，也象征太阳中炽热不息的光核（古人亦常联想为太阳黑子或金乌）。至汉代隶变，圆形外框化曲为直成为方框，中央之点拉长为一横，终成今日端庄的楷书「日」字。",
        "memoryTip": "一轮圆日中间一点光，化圆为方变成竖长框。",
        "culturalQuote": {"text": "大漠孤烟直，长河落日圆。", "source": "唐·王维《使至塞上》"},
        "commonWords": [
            {"word": "日光", "pinyin": "rì guāng", "meaning": "太阳发出的光芒。", "example": "清晨的日光洒满古旧的窗棂。"},
            {"word": "日历", "pinyin": "rì lì", "meaning": "记录年月日与节气的历书。", "example": "翻开新一页日历，又逢立春。"},
            {"word": "旭日", "pinyin": "xù rì", "meaning": "清晨初升的太阳。", "example": "旭日东升，海面泛起碎金般的波光。"},
            {"word": "昔日", "pinyin": "xī rì", "meaning": "往日、从前。", "example": "漫步古城，犹见昔日繁华风貌。"},
        ],
        "idioms": [
            {"word": "日新月异", "pinyin": "rì xīn yuè yì", "meaning": "每天都在更新，每月都有变化，形容进步极快。"},
            {"word": "光天化日", "pinyin": "guāng tiān huà rì", "meaning": "原指太平盛世，后形容大庭广众、明明白白。"},
            {"word": "如日中天", "pinyin": "rú rì zhōng tiān", "meaning": "好像太阳升到正中天，比喻事物正处于最兴盛的时期。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_line("oracle", [(100, 32), (144, 68), (138, 134), (100, 166)]),
                    s_line("oracle", [(100, 32), (56, 68), (62, 134), (100, 166)]),
                    blob(100, 100, 8.5, 8.5),
                ],
                "bronze": [
                    *s_ring("bronze", 100, 100, 48, 56),
                    blob(100, 100, 11, 9.5),
                ],
                "seal": [
                    *s_ring("seal", 100, 100, 44, 62),
                    s_line("seal", [(68, 100), (132, 100)]),
                ],
                "clerical": [
                    *s_box("clerical", 50, 44, 150, 156),
                    s_line("clerical", [(56, 100), (144, 100)]),
                ],
                "regular": [
                    *s_box("regular", 58, 34, 142, 166),
                    s_line("regular", [(62, 98), (138, 98)]),
                ],
            },
            {
                "oracle": "商代刀刻不便画正圆，常作菱形或多边轮廓，中央刻一点表太阳光实。",
                "bronze": "西周青铜浇铸线条圆润肥厚，太阳外轮重现饱满椭圆，圆点浑圆。",
                "seal": "秦代小篆趋向修长规整，中心圆点开始横向伸展为短横。",
                "clerical": "汉代「隶变」化圆为方，整体偏扁阔，笔画初现波磔方折。",
                "regular": "魏晋楷书定型为竖长矩形四笔，横平竖直，结构端稳。",
            },
        ),
    })

    # 2. 月
    chars.append({
        "char": "月",
        "pinyins": ["yuè"],
        "radical": "月",
        "strokeCount": 4,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "天文自然",
        "coreMeaning": "象一弯新月之形，因月亮多缺故以弯月示之。",
        "etymologyStory": "古人仰观天象，见太阳常满而月亮多亏，故以满圆画「日」，以一弯蛾眉新月画「月」。甲骨文的「月」字就像一钩明亮的弯月，腹内一竖或一点象征月影桂树。小篆仍保留婀娜的弯钩姿态；至隶书与楷书，月牙逐渐挺直，腹中一点演变为两条平稳的横画，既典雅又便于书写。",
        "memoryTip": "日满常圆，月弯如钩，月牙拉直成两横。",
        "culturalQuote": {"text": "海上生明月，天涯共此时。", "source": "唐·张九龄《望月怀远》"},
        "commonWords": [
            {"word": "明月", "pinyin": "míng yuè", "meaning": "皎洁明亮的月亮。", "example": "举头望明月，低头思故乡。"},
            {"word": "岁月", "pinyin": "suì yuè", "meaning": "流逝的年月与时光。", "example": "汉字承载着三千年华夏岁月。"},
            {"word": "月色", "pinyin": "yuè sè", "meaning": "月光的色泽与景致。", "example": "荷塘月色清幽静谧。"},
            {"word": "圆月", "pinyin": "yuán yuè", "meaning": "十五满月。", "example": "中秋之夜，圆月高悬中天。"},
        ],
        "idioms": [
            {"word": "花好月圆", "pinyin": "huā hǎo yuè yuán", "meaning": "花儿正盛，月亮正圆，比喻美好圆满的团聚。"},
            {"word": "水中捞月", "pinyin": "shuǐ zhōng lāo yuè", "meaning": "比喻去做根本做不到的事情，徒劳无功。"},
            {"word": "闭月羞花", "pinyin": "bì yuè xiū huā", "meaning": "形容女子容貌极其美丽，令明月躲藏、鲜花含羞。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_quad("oracle", (128, 32), (50, 96), (122, 168)),
                    s_quad("oracle", (128, 32), (88, 96), (122, 168)),
                    s_line("oracle", [(94, 86), (92, 114)], 0.8),
                ],
                "bronze": [
                    s_quad("bronze", (134, 30), (46, 98), (126, 168)),
                    s_quad("bronze", (134, 30), (92, 98), (126, 168)),
                    s_line("bronze", [(96, 86), (96, 114)], 0.85),
                ],
                "seal": [
                    s_cubic("seal", (134, 32), (62, 54), (56, 134), (118, 168)),
                    s_quad("seal", (134, 32), (104, 98), (118, 168)),
                    s_line("seal", [(88, 86), (110, 86)], 0.85),
                    s_line("seal", [(88, 116), (112, 116)], 0.85),
                ],
                "clerical": [
                    s_quad("clerical", (66, 38), (66, 120), (48, 166)),
                    s_line("clerical", [(66, 40), (140, 40), (140, 162), (122, 152)]),
                    s_line("clerical", [(68, 84), (136, 84)]),
                    s_line("clerical", [(66, 122), (136, 122)]),
                ],
                "regular": [
                    s_quad("regular", (66, 32), (66, 120), (46, 168)),
                    s_line("regular", [(66, 34), (138, 34), (138, 166), (120, 152)]),
                    s_line("regular", [(68, 80), (134, 80)]),
                    s_line("regular", [(66, 120), (134, 120)]),
                ],
            },
            {
                "oracle": "商代甲骨文宛如一弯纤细的新月，内刻一短竖以象月面阴翳。",
                "bronze": "西周金文月牙更显丰腴厚重，弯弧流畅富有张力。",
                "seal": "小篆保留弯月曲线，月腹内逐渐生出两条横向短饰。",
                "clerical": "汉代隶书将弯月拉直为左撇右竖钩，轮廓方正化。",
                "regular": "楷书左撇舒展、右折挺拔，内含两横，清朗挺秀。",
            },
        ),
    })

    # 3. 山
    chars.append({
        "char": "山",
        "pinyins": ["shān"],
        "radical": "山",
        "strokeCount": 3,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "天文自然",
        "coreMeaning": "象群峰并立、中峰高耸之形。",
        "etymologyStory": "「山」是最直观的象形字之一。甲骨文的「山」字画出三座相连的尖顶山峰，中间主峰高耸入云，左右辅峰拱卫，底部相连如宽厚山脉。金文将三峰绘成丰满的实心三角山峦；小篆线条化作三道柔和并立的拱弧；至隶书与楷书，三道山峰抽象为三根挺拔竖笔，一横托底，仅三笔便写尽巍峨山势。",
        "memoryTip": "三峰并立中峰高，一横托起群山脚。",
        "culturalQuote": {"text": "会当凌绝顶，一览众山小。", "source": "唐·杜甫《望岳》"},
        "commonWords": [
            {"word": "山川", "pinyin": "shān chuān", "meaning": "高山与河流，泛指祖国大好河山。", "example": "万里山川尽收眼底。"},
            {"word": "山峰", "pinyin": "shān fēng", "meaning": "高耸的山顶。", "example": "云雾缭绕在险峻的山峰之间。"},
            {"word": "青山", "pinyin": "qīng shān", "meaning": "林木葱郁的山峦。", "example": "绿水青山就是金山银山。"},
            {"word": "泰山", "pinyin": "tài shān", "meaning": "五岳之尊，象征稳重崇高。", "example": "稳如泰山，处变不惊。"},
        ],
        "idioms": [
            {"word": "愚公移山", "pinyin": "yú gōng yí shān", "meaning": "比喻坚持不懈、不怕困难的奋斗精神。"},
            {"word": "山清水秀", "pinyin": "shān qīng shuǐ xiù", "meaning": "形容风景优美清新。"},
            {"word": "开门见山", "pinyin": "kāi mén jiàn shān", "meaning": "比喻说话或写文章直截了当，切入主题。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_line("oracle", [(32, 152), (56, 78), (78, 146), (100, 42), (122, 146), (144, 78), (168, 152)]),
                    s_line("oracle", [(30, 152), (170, 152)]),
                ],
                "bronze": [
                    s_quad("bronze", (34, 152), (54, 62), (76, 150), 1.1),
                    s_quad("bronze", (74, 150), (100, 28), (126, 150), 1.15),
                    s_quad("bronze", (124, 150), (146, 62), (166, 152), 1.1),
                    s_line("bronze", [(30, 152), (170, 152)], 1.05),
                ],
                "seal": [
                    s_line("seal", [(100, 38), (100, 152)]),
                    s_quad("seal", (42, 74), (40, 150), (100, 152)),
                    s_quad("seal", (158, 74), (160, 150), (100, 152)),
                ],
                "clerical": [
                    s_line("clerical", [(100, 36), (100, 150)]),
                    s_line("clerical", [(44, 80), (44, 150), (156, 148)]),
                    s_line("clerical", [(156, 78), (156, 158)]),
                ],
                "regular": [
                    s_line("regular", [(100, 34), (100, 152)]),
                    s_line("regular", [(46, 78), (46, 154), (154, 148)]),
                    s_line("regular", [(154, 74), (154, 162)]),
                ],
            },
            {
                "oracle": "三峰尖耸、底座相连，宛如远眺连绵群山的剪影。",
                "bronze": "金文将山体加厚圆润，凸显雄浑厚重之势。",
                "seal": "小篆彻底线条化，中竖挺立，左右双弧托底呼应。",
                "clerical": "隶书圆弧变折角，底横微扬，形态宽博稳重。",
                "regular": "楷书三笔成型：中竖居正，竖折平展，右竖微顿收笔。",
            },
        ),
    })

    # 4. 水
    chars.append({
        "char": "水",
        "pinyins": ["shuǐ"],
        "radical": "水",
        "strokeCount": 4,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "天文自然",
        "coreMeaning": "象江河蜿蜒奔流、两岸水花飞溅之形。",
        "etymologyStory": "甲骨文的「水」字充满灵动感：中间是一道曲折蜿蜒的主河道，两侧点缀四滴飞溅的浪花。金文与小篆基本延续「中流夹水点」的优美构图，宛若俯瞰大河奔涌。汉代隶书将蜿蜒水流拉直为中竖，左右四点分别连结成横撇与撇捺，最终凝练为楷书飘逸灵动的「水」字。",
        "memoryTip": "中间一条弯河道，左右水花溅两旁。",
        "culturalQuote": {"text": "上善若水，水善利万物而不争。", "source": "先秦·《道德经》"},
        "commonWords": [
            {"word": "山水", "pinyin": "shān shuǐ", "meaning": "山岳与江河，亦指中国传统山水画。", "example": "这幅水墨山水意境深远。"},
            {"word": "泉水", "pinyin": "quán shuǐ", "meaning": "从地下涌出的清泉。", "example": "山间泉水叮咚作响。"},
            {"word": "水墨", "pinyin": "shuǐ mò", "meaning": "用水调和墨汁绘制的传统画风。", "example": "页面融入了典雅的水墨美学。"},
            {"word": "河水", "pinyin": "hé shuǐ", "meaning": "河流中的水。", "example": "春风吹绿了两岸河水。"},
        ],
        "idioms": [
            {"word": "饮水思源", "pinyin": "yǐn shuǐ sī yuán", "meaning": "喝水时想起水是从哪儿来的，比喻不忘本。"},
            {"word": "水滴石穿", "pinyin": "shuǐ dī shí chuān", "meaning": "水不断滴落能穿透石头，比喻持之以恒终能成功。"},
            {"word": "行云流水", "pinyin": "xíng yún liú shuǐ", "meaning": "形容文章、书法或乐曲自然流畅，不受拘束。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_cubic("oracle", (102, 30), (76, 76), (126, 124), (98, 170)),
                    s_quad("oracle", (58, 52), (48, 72), (60, 86), 0.75),
                    s_quad("oracle", (60, 114), (48, 134), (60, 150), 0.75),
                    s_quad("oracle", (142, 52), (152, 72), (140, 86), 0.75),
                    s_quad("oracle", (140, 114), (152, 134), (140, 150), 0.75),
                ],
                "bronze": [
                    s_cubic("bronze", (100, 28), (74, 78), (126, 122), (100, 172)),
                    s_quad("bronze", (56, 54), (46, 72), (60, 88), 0.78),
                    s_quad("bronze", (58, 116), (48, 134), (62, 150), 0.78),
                    s_quad("bronze", (144, 54), (154, 72), (140, 88), 0.78),
                    s_quad("bronze", (142, 116), (152, 134), (138, 150), 0.78),
                ],
                "seal": [
                    s_cubic("seal", (100, 30), (80, 78), (120, 124), (100, 170)),
                    s_cubic("seal", (58, 44), (46, 72), (72, 92), (50, 146), 0.85),
                    s_cubic("seal", (142, 44), (154, 72), (128, 92), (150, 146), 0.85),
                ],
                "clerical": [
                    s_line("clerical", [(100, 32), (100, 166), (82, 154)]),
                    s_line("clerical", [(42, 82), (80, 82), (38, 148)]),
                    s_line("clerical", [(154, 62), (112, 96)]),
                    s_quad("clerical", (106, 92), (136, 128), (170, 154)),
                ],
                "regular": [
                    s_line("regular", [(100, 28), (100, 168), (82, 152)]),
                    s_line("regular", [(40, 84), (78, 80), (36, 148)]),
                    s_line("regular", [(152, 60), (110, 96)]),
                    s_quad("regular", (104, 90), (134, 130), (168, 154)),
                ],
            },
            {
                "oracle": "中流曲折如长河，左右四点如奔流溅起的水花。",
                "bronze": "金文延续曲水构图，水流线条更加圆劲饱满。",
                "seal": "小篆两侧水点连缀为对称曲流，极富装饰对称美。",
                "clerical": "隶变将中流拉直出钩，左侧变为横撇，右侧舒展为撇捺。",
                "regular": "楷书四笔中宫收紧、撇捺飞扬，静中有动。",
            },
        ),
    })

    # 5. 火
    chars.append({
        "char": "火",
        "pinyins": ["huǒ"],
        "radical": "火",
        "strokeCount": 4,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "天文自然",
        "coreMeaning": "象烈焰向上升腾、火星飞舞之形。",
        "etymologyStory": "先民钻木取火，视火为文明之光。甲骨文的「火」字像一簇熊熊燃烧的柴火：底部宽展，三股火焰尖锐上窜，形态与「山」有几分神似，但线条更显跃动飘逸。金文在火焰两侧加上跃动的火星；小篆将底部火焰柔和为「人」字形主焰并夹以双焰；隶书与楷书由此定型为左右两点配中间舒展的「人」字。",
        "memoryTip": "一簇火苗向上燃，两点火星跳两边。",
        "culturalQuote": {"text": "野火烧不尽，春风吹又生。", "source": "唐·白居易《赋得古原草送别》"},
        "commonWords": [
            {"word": "星火", "pinyin": "xīng huǒ", "meaning": "微小的火星，常比喻新生希望。", "example": "星星之火，可以燎原。"},
            {"word": "灯火", "pinyin": "dēng huǒ", "meaning": "灯光与火光。", "example": "万家灯火映照着静谧的夜空。"},
            {"word": "火炬", "pinyin": "huǒ jù", "meaning": "燃烧的火把，象征传承与光明。", "example": "文化薪火代代相传。"},
            {"word": "花火", "pinyin": "huā huǒ", "meaning": "绚烂的烟花或火花。", "example": "思想碰撞出创新的花火。"},
        ],
        "idioms": [
            {"word": "薪火相传", "pinyin": "xīn huǒ xiāng chuán", "meaning": "古时以柴草接续燃烧，比喻学问与技艺代代传承。"},
            {"word": "炉火纯青", "pinyin": "lú huǒ chún qīng", "meaning": "比喻功夫或技艺达到了纯熟完美的境界。"},
            {"word": "火树银花", "pinyin": "huǒ shù yín huā", "meaning": "形容节庆夜晚灯火通明、烟花绚丽的盛景。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_quad("oracle", (42, 152), (76, 98), (100, 38)),
                    s_quad("oracle", (158, 152), (124, 98), (100, 38)),
                    s_quad("oracle", (46, 150), (42, 108), (58, 76), 0.85),
                    s_quad("oracle", (154, 150), (158, 108), (142, 76), 0.85),
                ],
                "bronze": [
                    s_quad("bronze", (44, 156), (92, 114), (100, 34)),
                    s_quad("bronze", (156, 156), (108, 114), (100, 34)),
                    blob(52, 82, 9, 15, -18),
                    blob(148, 82, 9, 15, 18),
                ],
                "seal": [
                    s_quad("seal", (100, 34), (96, 112), (44, 162)),
                    s_quad("seal", (100, 92), (118, 134), (156, 162)),
                    s_quad("seal", (50, 68), (56, 96), (68, 108), 0.85),
                    s_quad("seal", (150, 68), (144, 96), (132, 108), 0.85),
                ],
                "clerical": [
                    s_quad("clerical", (100, 34), (98, 116), (40, 164)),
                    s_quad("clerical", (98, 102), (126, 136), (168, 162)),
                    s_line("clerical", [(48, 76), (64, 102)], 0.9),
                    s_line("clerical", [(152, 72), (132, 98)], 0.9),
                ],
                "regular": [
                    s_quad("regular", (100, 30), (98, 118), (38, 166)),
                    s_quad("regular", (98, 104), (126, 140), (166, 166)),
                    s_line("regular", [(46, 74), (62, 104)], 0.9),
                    s_line("regular", [(152, 68), (130, 98)], 0.9),
                ],
            },
            {
                "oracle": "三股锐焰升腾而起，勾勒出篝火跃动的原始意象。",
                "bronze": "金文将两侧小火苗独立为跃动火星，主焰高耸居中。",
                "seal": "小篆线条匀净，主焰呈现人字形分叉，双点对称呼应。",
                "clerical": "隶书右捺波磔展开，左点右撇节奏分明。",
                "regular": "楷书四笔结构舒展，中撇挺拔、捺脚有力，宛若烈焰生辉。",
            },
        ),
    })

    # 6. 木
    chars.append({
        "char": "木",
        "pinyins": ["mù"],
        "radical": "木",
        "strokeCount": 4,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "天文自然",
        "coreMeaning": "象树木枝叶上伸、根系下扎之形。",
        "etymologyStory": "「木」字生动地刻画了一棵完整的大树：中间一竖是挺拔的树干，上部左右上扬的曲线是舒展的枝丫，下部左右下垂的线条是深扎土壤的树根。《说文解字》解释「木，冒也，冒地而生」。由「木」衍生出无数常用字：双木成「林」，三木成「森」，木下加一横为「本」（树根），木上加一横为「末」（树梢），足见古人造字之精妙。",
        "memoryTip": "一竖树干顶天立，上伸枝丫下扎根。",
        "culturalQuote": {"text": "十年树木，百年树人。", "source": "先秦·《管子·权修》"},
        "commonWords": [
            {"word": "树木", "pinyin": "shù mù", "meaning": "木本植物的总称。", "example": "校园里树木葱茏，绿荫如盖。"},
            {"word": "木雕", "pinyin": "mù diāo", "meaning": "以木材雕刻而成的传统工艺品。", "example": "博物馆珍藏着明清时期的精美木雕。"},
            {"word": "草木", "pinyin": "cǎo mù", "meaning": "花草与树木，泛指植物。", "example": "春雨润泽，万物草木复苏。"},
            {"word": "乔木", "pinyin": "qiáo mù", "meaning": "树干高大挺直的树木。", "example": "古刹旁挺立着几株千年乔木。"},
        ],
        "idioms": [
            {"word": "入木三分", "pinyin": "rù mù sān fēn", "meaning": "原形容王羲之书法笔力刚劲透入木板，后比喻见解极为深刻。"},
            {"word": "独木成林", "pinyin": "dú mù chéng lín", "meaning": "一棵大树便能蔚然成林，常形容榕树奇观。"},
            {"word": "移花接木", "pinyin": "yí huā jiē mù", "meaning": "原为园艺嫁接之术，后多比喻暗中调换手段。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_line("oracle", [(100, 32), (100, 168)]),
                    s_quad("oracle", (100, 80), (74, 72), (50, 46)),
                    s_quad("oracle", (100, 80), (126, 72), (150, 46)),
                    s_quad("oracle", (100, 120), (74, 128), (50, 156)),
                    s_quad("oracle", (100, 120), (126, 128), (150, 156)),
                ],
                "bronze": [
                    s_line("bronze", [(100, 30), (100, 170)]),
                    s_quad("bronze", (100, 82), (70, 74), (46, 52)),
                    s_quad("bronze", (100, 82), (130, 74), (154, 52)),
                    s_quad("bronze", (100, 118), (70, 128), (48, 158)),
                    s_quad("bronze", (100, 118), (130, 128), (152, 158)),
                ],
                "seal": [
                    s_line("seal", [(100, 30), (100, 170)]),
                    s_quad("seal", (42, 68), (100, 96), (158, 68)),
                    s_quad("seal", (100, 92), (76, 134), (48, 164)),
                    s_quad("seal", (100, 92), (124, 134), (152, 164)),
                ],
                "clerical": [
                    s_line("clerical", [(36, 78), (164, 78)]),
                    s_line("clerical", [(100, 32), (100, 168)]),
                    s_quad("clerical", (98, 80), (74, 126), (36, 156)),
                    s_quad("clerical", (102, 80), (130, 126), (168, 156)),
                ],
                "regular": [
                    s_line("regular", [(36, 74), (164, 74)]),
                    s_line("regular", [(100, 28), (100, 172)]),
                    s_quad("regular", (98, 76), (72, 124), (36, 156)),
                    s_quad("regular", (102, 76), (130, 124), (168, 156)),
                ],
            },
            {
                "oracle": "中竖为干，上叉为枝，下叉为根，一棵完整大树跃然甲骨。",
                "bronze": "金文枝干浑厚，枝根对称舒张，更具生命力。",
                "seal": "小篆上部双枝连成一道平缓弯弧，下部树根修长垂落。",
                "clerical": "隶书将上部弯弧拉平为长横，下部演变为飘逸撇捺。",
                "regular": "楷书横竖垂直交叉、撇捺平衡舒展，成为汉字基础构字大部首。",
            },
        ),
    })

    # 7. 雨
    chars.append({
        "char": "雨",
        "pinyins": ["yǔ", "yù"],
        "radical": "雨",
        "strokeCount": 8,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "天文自然",
        "coreMeaning": "象天穹乌云之下、雨滴纷纷降落之形。",
        "etymologyStory": "甲骨文的「雨」字极富诗意：顶上一横代表苍穹天幕，下方排列着一串串垂直飘落的雨滴。金文在天幕之下添上了翻卷的云层轮廓，让「云行雨施」的画面更加完整。小篆将云层定型为拱形外罩，中央垂一竖柱、两侧布四点雨滴；隶书与楷书继承此结构，化圆为方，成就了清润雅致的「雨」字。",
        "memoryTip": "一横天穹罩乌云，四点雨滴落纷纷。",
        "culturalQuote": {"text": "好雨知时节，当春乃发生。", "source": "唐·杜甫《春夜喜雨》"},
        "commonWords": [
            {"word": "春雨", "pinyin": "chūn yǔ", "meaning": "春季降落的细雨。", "example": "随风潜入夜，润物细无声。"},
            {"word": "雨露", "pinyin": "yǔ lù", "meaning": "雨水与露珠，比喻恩泽润养。", "example": "万物承雨露而欣欣向荣。"},
            {"word": "烟雨", "pinyin": "yān yǔ", "meaning": "如烟似雾的江南细雨。", "example": "烟雨江南，画船听雨眠。"},
            {"word": "细雨", "pinyin": "xì yǔ", "meaning": "细密轻柔的雨丝。", "example": "青石板路在细雨中泛着微光。"},
        ],
        "idioms": [
            {"word": "风雨同舟", "pinyin": "fēng yǔ tóng zhōu", "meaning": "在狂风暴雨中同乘一条船，比喻患难与共。"},
            {"word": "春风化雨", "pinyin": "chūn fēng huà yǔ", "meaning": "适宜草木生长的风雨，比喻良好而润物无声的教育。"},
            {"word": "未雨绸缪", "pinyin": "wèi yǔ chóu móu", "meaning": "天未下雨便先修补门窗，比喻凡事预先做好准备。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_line("oracle", [(40, 44), (160, 44)]),
                    s_line("oracle", [(62, 68), (62, 94)], 0.8),
                    s_line("oracle", [(100, 68), (100, 94)], 0.8),
                    s_line("oracle", [(138, 68), (138, 94)], 0.8),
                    s_line("oracle", [(62, 118), (62, 146)], 0.8),
                    s_line("oracle", [(100, 118), (100, 146)], 0.8),
                    s_line("oracle", [(138, 118), (138, 146)], 0.8),
                ],
                "bronze": [
                    s_line("bronze", [(36, 40), (164, 40)]),
                    s_quad("bronze", (44, 152), (44, 62), (100, 62)),
                    s_quad("bronze", (156, 152), (156, 62), (100, 62)),
                    s_line("bronze", [(100, 44), (100, 154)]),
                    blob(72, 92, 6, 10),
                    blob(72, 130, 6, 10),
                    blob(128, 92, 6, 10),
                    blob(128, 130, 6, 10),
                ],
                "seal": [
                    s_line("seal", [(38, 38), (162, 38)]),
                    s_quad("seal", (44, 154), (44, 64), (100, 64)),
                    s_quad("seal", (156, 154), (156, 64), (100, 64)),
                    s_line("seal", [(100, 40), (100, 158)]),
                    s_line("seal", [(66, 86), (78, 100)], 0.8),
                    s_line("seal", [(66, 122), (78, 136)], 0.8),
                    s_line("seal", [(122, 86), (134, 100)], 0.8),
                    s_line("seal", [(122, 122), (134, 136)], 0.8),
                ],
                "clerical": [
                    s_line("clerical", [(36, 40), (164, 40)]),
                    s_line("clerical", [(42, 72), (42, 158)]),
                    s_line("clerical", [(42, 72), (158, 72), (158, 158), (140, 148)]),
                    s_line("clerical", [(100, 42), (100, 156)]),
                    s_line("clerical", [(64, 94), (80, 106)], 0.8),
                    s_line("clerical", [(64, 126), (80, 138)], 0.8),
                    s_line("clerical", [(120, 94), (136, 106)], 0.8),
                    s_line("clerical", [(120, 126), (136, 138)], 0.8),
                ],
                "regular": [
                    s_line("regular", [(38, 38), (162, 38)]),
                    s_line("regular", [(44, 72), (44, 160)]),
                    s_line("regular", [(44, 72), (156, 72), (156, 160), (138, 148)]),
                    s_line("regular", [(100, 40), (100, 158)]),
                    s_line("regular", [(64, 94), (80, 106)], 0.8),
                    s_line("regular", [(64, 126), (80, 138)], 0.8),
                    s_line("regular", [(120, 94), (136, 106)], 0.8),
                    s_line("regular", [(120, 126), (136, 138)], 0.8),
                ],
            },
            {
                "oracle": "一横示天，下方细密竖点如绵绵雨丝从天而降。",
                "bronze": "金文加入拱形云层与中柱，画面由「天雨」升华为「云雨」。",
                "seal": "小篆拱罩圆润对称，左右四点雨滴排列工整。",
                "clerical": "隶书将拱形云罩化曲为方框，横画舒展稳健。",
                "regular": "楷书八笔清晰匀称，成为雷、雪、霜、雾等气象字之母部。",
            },
        ),
    })

    # 8. 人
    chars.append({
        "char": "人",
        "pinyins": ["rén"],
        "radical": "人",
        "strokeCount": 2,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "生灵万物",
        "coreMeaning": "象侧面垂臂躬身而立之人，寓谦逊有礼与相互支撑。",
        "etymologyStory": "甲骨文的「人」字并非正面大字张开（正面站立为「大」），而是一位侧面站立、双臂自然前垂、微微躬身行礼的人影，体现了华夏文明崇尚谦和礼让的精神。金文与小篆仍保留优雅的侧身弧度；至隶书与楷书，侧身垂臂抽象为一撇一捺、两笔互撑，寄托了「人与人彼此扶持方能顶天立地」的东方哲思。",
        "memoryTip": "一撇一捺互相撑，古时侧身作揖人。",
        "culturalQuote": {"text": "天地之性人为贵。", "source": "先秦·《孝经》"},
        "commonWords": [
            {"word": "人文", "pinyin": "rén wén", "meaning": "人类社会的各种文化现象。", "example": "数字人文让古老典籍重焕新生。"},
            {"word": "人才", "pinyin": "rén cái", "meaning": "德才兼备的优秀之人。", "example": "创新创业大赛汇聚青年人才。"},
            {"word": "故人", "pinyin": "gù rén", "meaning": "老朋友、旧相识。", "example": "劝君更尽一杯酒，西出阳关无故人。"},
            {"word": "人生", "pinyin": "rén shēng", "meaning": "人的一生历程。", "example": "以热爱点亮多彩人生。"},
        ],
        "idioms": [
            {"word": "人杰地灵", "pinyin": "rén jié dì líng", "meaning": "杰出的人物使山川土地也显得灵秀非凡。"},
            {"word": "以人为本", "pinyin": "yǐ rén wéi běn", "meaning": "把人的需求与价值放在核心位置。"},
            {"word": "天人合一", "pinyin": "tiān rén hé yī", "meaning": "中国古代哲学思想，强调人与自然和谐共生。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_quad("oracle", (118, 34), (92, 92), (112, 168)),
                    s_quad("oracle", (102, 74), (72, 96), (62, 128)),
                ],
                "bronze": [
                    s_quad("bronze", (122, 32), (88, 92), (116, 168)),
                    s_quad("bronze", (100, 74), (68, 98), (58, 134)),
                ],
                "seal": [
                    s_quad("seal", (118, 32), (88, 100), (54, 168)),
                    s_quad("seal", (96, 80), (116, 122), (144, 166)),
                ],
                "clerical": [
                    s_quad("clerical", (106, 34), (88, 112), (38, 166)),
                    s_quad("clerical", (90, 90), (124, 134), (168, 164)),
                ],
                "regular": [
                    s_quad("regular", (104, 30), (88, 112), (36, 168)),
                    s_quad("regular", (88, 86), (124, 134), (166, 166)),
                ],
            },
            {
                "oracle": "侧面躬身、垂臂而立的象形，线条瘦硬挺拔。",
                "bronze": "金文躯干微弯、双臂自然前伸，颇具温润礼仪之态。",
                "seal": "小篆线条舒展拉长，两笔逐渐演化为左右分立的架构。",
                "clerical": "隶书捺画波磔舒扬，与左撇形成稳固三角支撑。",
                "regular": "楷书化繁为简，仅一撇一捺，顶天立地、互为倚靠。",
            },
        ),
    })

    # 9. 鱼
    chars.append({
        "char": "鱼",
        "pinyins": ["yú"],
        "radical": "鱼",
        "strokeCount": 8,
        "structure": "上下结构",
        "creationMethod": "象形",
        "category": "生灵万物",
        "coreMeaning": "象游鱼尖头、鳞身、分叉尾鳍之形。",
        "etymologyStory": "甲骨文的「鱼」字堪称一幅精巧的剪纸画：上端是尖尖的鱼嘴与圆眼，中间鼓鼓的鱼腹绘满交错鱼鳞，两侧伸出胸鳍，下端则是灵动分叉的鱼尾。金文与小篆仍完整保留鱼头、鳞甲与燕尾；汉代隶书为了书写快捷，将分叉鱼尾演变为底部的四个点（即繁体「魚」的四点底），新中国汉字简化时又将四点凝练为底部的平稳一长横，便是今天的「鱼」字。",
        "memoryTip": "尖头鱼嘴田字鳞，分叉鱼尾变一横。",
        "culturalQuote": {"text": "子非鱼，安知鱼之乐？", "source": "先秦·《庄子·秋水》"},
        "commonWords": [
            {"word": "游鱼", "pinyin": "yóu yú", "meaning": "水中自由游动的鱼儿。", "example": "潭水清澈见底，游鱼细石历历可数。"},
            {"word": "年鱼", "pinyin": "nián yú", "meaning": "年节象征富足有余的吉庆之鱼。", "example": "年画里胖娃娃怀抱锦鲤，寓意年年有余。"},
            {"word": "鱼跃", "pinyin": "yú yuè", "meaning": "鱼儿跃出水面。", "example": "鸢飞戾天，鱼跃于渊。"},
            {"word": "锦鲤", "pinyin": "jǐn lǐ", "meaning": "色彩斑斓的观赏鲤鱼。", "example": "池中锦鲤穿梭于荷叶之间。"},
        ],
        "idioms": [
            {"word": "如鱼得水", "pinyin": "rú yú dé shuǐ", "meaning": "好像鱼儿得到水流，比喻找到了最适合自己的环境或知音。"},
            {"word": "年年有余", "pinyin": "nián nián yǒu yú", "meaning": "借「鱼」谐音「余」，祝愿每年生活富足有结余。"},
            {"word": "鱼跃龙门", "pinyin": "yú yuè lóng mén", "meaning": "比喻历经磨砺后一举成功、地位跃升。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_quad("oracle", (100, 26), (56, 76), (100, 134)),
                    s_quad("oracle", (100, 26), (144, 76), (100, 134)),
                    s_line("oracle", [(74, 74), (126, 74)], 0.75),
                    s_line("oracle", [(74, 102), (126, 102)], 0.75),
                    s_line("oracle", [(100, 56), (100, 126)], 0.75),
                    s_line("oracle", [(100, 134), (72, 168)], 0.85),
                    s_line("oracle", [(100, 134), (128, 168)], 0.85),
                ],
                "bronze": [
                    s_quad("bronze", (100, 24), (54, 76), (100, 134)),
                    s_quad("bronze", (100, 24), (146, 76), (100, 134)),
                    s_line("bronze", [(72, 74), (128, 74)], 0.75),
                    s_line("bronze", [(74, 102), (126, 102)], 0.75),
                    s_line("bronze", [(100, 58), (100, 124)], 0.75),
                    s_quad("bronze", (100, 132), (82, 154), (66, 170), 0.9),
                    s_quad("bronze", (100, 132), (118, 154), (134, 170), 0.9),
                ],
                "seal": [
                    s_line("seal", [(100, 26), (72, 54), (128, 54), (100, 26)], 0.85),
                    *s_box("seal", 64, 62, 136, 124, 0.85),
                    s_line("seal", [(100, 62), (100, 124)], 0.8),
                    s_line("seal", [(64, 93), (136, 93)], 0.8),
                    s_quad("seal", (84, 126), (74, 152), (56, 168), 0.85),
                    s_quad("seal", (116, 126), (126, 152), (144, 168), 0.85),
                ],
                "clerical": [
                    s_line("clerical", [(84, 26), (56, 60)], 0.85),
                    s_line("clerical", [(78, 38), (124, 38), (104, 64)], 0.85),
                    *s_box("clerical", 58, 66, 142, 130, 0.85),
                    s_line("clerical", [(100, 66), (100, 130)], 0.8),
                    s_line("clerical", [(58, 98), (142, 98)], 0.8),
                    s_line("clerical", [(42, 156), (158, 156)], 0.95),
                ],
                "regular": [
                    s_quad("regular", (84, 24), (72, 46), (52, 66), 0.85),
                    s_line("regular", [(78, 38), (124, 38), (104, 66)], 0.85),
                    *s_box("regular", 58, 68, 142, 132, 0.88),
                    s_line("regular", [(100, 68), (100, 132)], 0.82),
                    s_line("regular", [(60, 100), (140, 100)], 0.82),
                    s_line("regular", [(36, 160), (164, 160)], 0.95),
                ],
            },
            {
                "oracle": "尖首、鳞腹、分叉燕尾一应俱全，活脱一条向上游弋的鱼儿。",
                "bronze": "金文鱼腹圆润，尾鳍如羽翼般舒展，富有动态感。",
                "seal": "小篆将鱼身规整为「田」字鳞格，上留尖头、下保留分叉尾。",
                "clerical": "隶书结构方正化，底部鱼尾开始简化收束。",
                "regular": "现代楷书上「⺈」为首、中「田」为鳞、底一横托尾，简洁俊朗。",
            },
        ),
    })

    # 10. 马
    chars.append({
        "char": "马",
        "pinyins": ["mǎ"],
        "radical": "马",
        "strokeCount": 3,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "生灵万物",
        "coreMeaning": "象骏马昂首、大目长鬣、四蹄奔腾之形。",
        "etymologyStory": "甲骨文的「马」字气韵生动：大大的眼睛炯炯有神，颈后飘逸着飞扬的鬃毛，四条修长的马腿迈步飞奔，身后拖着一条长尾。金文与小篆逐步将马头与马目线条化，仍保留飘动的鬃毛与四足。汉代隶书将四条马腿和长尾抽象成底部的四个点（繁体「馬」）；现代楷书进一步取自草书行笔，将繁复鬃尾化为三笔连贯的「马」字，宛若一骑绝尘。",
        "memoryTip": "高头大目长鬃飘，四蹄生风化一横。",
        "culturalQuote": {"text": "春风得意马蹄疾，一日看尽长安花。", "source": "唐·孟郊《登科后》"},
        "commonWords": [
            {"word": "骏马", "pinyin": "jùn mǎ", "meaning": "雄健善跑的良马。", "example": "草原上万千骏马奔腾如潮。"},
            {"word": "竹马", "pinyin": "zhú mǎ", "meaning": "儿童跨骑玩耍的竹竿，常指童年情谊。", "example": "郎骑竹马来，绕床弄青梅。"},
            {"word": "马车", "pinyin": "mǎ chē", "meaning": "由马拉动的车驾。", "example": "丝绸古道上驼铃与马车声不绝于耳。"},
            {"word": "千里马", "pinyin": "qiān lǐ mǎ", "meaning": "日行千里的良马，比喻出众人才。", "example": "世有伯乐，然后有千里马。"},
        ],
        "idioms": [
            {"word": "一马当先", "pinyin": "yī mǎ dāng xiān", "meaning": "原指作战冲锋在前，现比喻领先带头、勇于开拓。"},
            {"word": "马到成功", "pinyin": "mǎ dào chéng gōng", "meaning": "战马一到便取得胜利，形容事情顺利成功。"},
            {"word": "龙马精神", "pinyin": "lóng mǎ jīng shén", "meaning": "如神龙骏马般旺盛昂扬的精气神。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    *s_ring("oracle", 82, 48, 18, 14, 0.8),
                    s_line("oracle", [(100, 46), (132, 46)], 0.8),
                    s_line("oracle", [(102, 62), (136, 62)], 0.8),
                    s_line("oracle", [(102, 78), (136, 78)], 0.8),
                    s_quad("oracle", (94, 62), (96, 108), (144, 114)),
                    s_line("oracle", [(76, 114), (70, 162)], 0.8),
                    s_line("oracle", [(98, 114), (96, 162)], 0.8),
                    s_line("oracle", [(120, 114), (120, 162)], 0.8),
                    s_quad("oracle", (142, 112), (156, 134), (148, 168), 0.8),
                ],
                "bronze": [
                    *s_ring("bronze", 82, 46, 18, 14, 0.85),
                    s_line("bronze", [(100, 44), (138, 44)], 0.8),
                    s_line("bronze", [(102, 66), (138, 66)], 0.8),
                    s_quad("bronze", (96, 62), (98, 110), (146, 114)),
                    s_line("bronze", [(72, 118), (66, 162)], 0.8),
                    s_line("bronze", [(96, 118), (94, 162)], 0.8),
                    s_line("bronze", [(120, 118), (120, 162)], 0.8),
                    s_quad("bronze", (144, 114), (160, 138), (148, 168), 0.85),
                ],
                "seal": [
                    s_line("seal", [(70, 34), (136, 34)], 0.85),
                    s_line("seal", [(72, 34), (72, 116), (148, 116), (142, 162)], 0.9),
                    s_line("seal", [(74, 60), (134, 60)], 0.8),
                    s_line("seal", [(74, 86), (134, 86)], 0.8),
                    s_line("seal", [(102, 36), (102, 114)], 0.8),
                    s_line("seal", [(58, 138), (52, 162)], 0.8),
                    s_line("seal", [(84, 138), (82, 162)], 0.8),
                    s_line("seal", [(110, 138), (112, 162)], 0.8),
                ],
                "clerical": [
                    s_line("clerical", [(64, 38), (134, 38), (124, 96)], 0.95),
                    s_line("clerical", [(66, 46), (54, 104), (148, 102), (134, 162), (112, 152)], 0.95),
                    s_line("clerical", [(42, 134), (156, 130)], 0.95),
                ],
                "regular": [
                    s_line("regular", [(62, 36), (134, 36), (124, 96)], 1.0),
                    s_line("regular", [(64, 46), (52, 102), (150, 100), (136, 166), (112, 152)], 1.0),
                    s_line("regular", [(38, 130), (144, 126)], 1.0),
                ],
            },
            {
                "oracle": "高头大目、三缕飘逸马鬃、四足长尾，宛若一匹昂首嘶鸣的战马。",
                "bronze": "金文线条更显矫健厚重，长尾卷曲有力，神采飞扬。",
                "seal": "小篆将马头与鬃毛规范为方整格纹，下保留四蹄之象。",
                "clerical": "隶书大幅简化骨架，走向行草连贯笔意。",
                "regular": "现代楷书三笔一气呵成，上折昂首、下钩矫健、一横稳如马背。",
            },
        ),
    })

    # 11. 鸟
    chars.append({
        "char": "鸟",
        "pinyins": ["niǎo", "diǎo"],
        "radical": "鸟",
        "strokeCount": 5,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "生灵万物",
        "coreMeaning": "象长尾飞禽回首停枝、羽翼丰满之形。",
        "etymologyStory": "古人造字观察极为细腻：短尾之禽称为「隹」，长尾之禽称为「鸟」。甲骨文的「鸟」字犹如一只栖于枝头的精致小鸟——头顶有羽冠，脸上有圆眼与尖喙，胸腹丰满，身后拖着优美的长尾，下方还有一对抓枝的爪子。历经金文与小篆的装饰化，隶书将其羽爪简作四点，现代楷书以灵动五笔勾勒出「一撇冠羽、一点明眸、一折勾尾、一横托枝」的传神姿态。",
        "memoryTip": "一撇羽冠一点眼，长尾微翘立横枝。",
        "culturalQuote": {"text": "两个黄鹂鸣翠柳，一行白鹭上青天。", "source": "唐·杜甫《绝句》"},
        "commonWords": [
            {"word": "飞鸟", "pinyin": "fēi niǎo", "meaning": "展翅翱翔的鸟儿。", "example": "落霞与孤鹜齐飞，飞鸟结伴归林。"},
            {"word": "百鸟", "pinyin": "bǎi niǎo", "meaning": "各种各样众多的鸟类。", "example": "一曲《百鸟朝凤》响彻云霄。"},
            {"word": "候鸟", "pinyin": "hòu niǎo", "meaning": "随季节迁徙的鸟类。", "example": "深秋时节，候鸟成群飞往南方湿地。"},
            {"word": "青鸟", "pinyin": "qīng niǎo", "meaning": "神话中传递喜讯的使者。", "example": "蓬山此去无多路，青鸟殷勤为探看。"},
        ],
        "idioms": [
            {"word": "鸟语花香", "pinyin": "niǎo yǔ huā xiāng", "meaning": "鸟儿欢鸣、花朵芬芳，形容春光无限美好。"},
            {"word": "小鸟依人", "pinyin": "xiǎo niǎo yī rén", "meaning": "像乖巧的小鸟依偎在人旁，形容温柔可人。"},
            {"word": "笨鸟先飞", "pinyin": "bèn niǎo xiān fēi", "meaning": "比喻自知条件不足而提前加倍努力、勤能补拙。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_quad("oracle", (94, 30), (66, 46), (76, 76)),
                    s_quad("oracle", (94, 30), (128, 42), (118, 80)),
                    blob(94, 52, 6, 6),
                    s_quad("oracle", (76, 76), (62, 118), (110, 134)),
                    s_quad("oracle", (118, 80), (144, 114), (110, 134)),
                    s_quad("oracle", (128, 122), (154, 146), (144, 168), 0.85),
                    s_line("oracle", [(94, 134), (82, 166)], 0.8),
                    s_line("oracle", [(110, 134), (116, 166)], 0.8),
                ],
                "bronze": [
                    s_quad("bronze", (96, 26), (64, 48), (76, 80)),
                    s_quad("bronze", (96, 26), (132, 46), (122, 82)),
                    blob(96, 54, 7, 7),
                    s_quad("bronze", (76, 80), (64, 124), (118, 134)),
                    s_quad("bronze", (122, 82), (148, 120), (146, 166)),
                    s_line("bronze", [(92, 136), (82, 166)], 0.85),
                ],
                "seal": [
                    s_line("seal", [(94, 24), (80, 44)], 0.85),
                    s_line("seal", [(70, 46), (130, 46), (126, 92), (72, 92), (70, 46)], 0.85),
                    s_line("seal", [(74, 70), (126, 70)], 0.8),
                    s_line("seal", [(72, 92), (72, 126), (148, 126), (138, 166)], 0.9),
                    s_line("seal", [(58, 148), (122, 148)], 0.8),
                ],
                "clerical": [
                    s_line("clerical", [(94, 24), (80, 46)], 0.9),
                    s_line("clerical", [(66, 48), (132, 48), (122, 98)], 0.95),
                    blob(96, 70, 7.5, 6, 25),
                    s_line("clerical", [(66, 50), (66, 114), (148, 114), (134, 166), (112, 154)], 0.95),
                    s_line("clerical", [(38, 138), (140, 134)], 0.95),
                ],
                "regular": [
                    s_quad("regular", (94, 22), (88, 36), (76, 48), 0.9),
                    s_line("regular", [(66, 48), (132, 48), (122, 98)], 0.95),
                    blob(96, 70, 7, 5.5, 28),
                    s_line("regular", [(66, 50), (66, 112), (150, 112), (136, 168), (114, 154)], 0.98),
                    s_line("regular", [(38, 138), (140, 134)], 0.95),
                ],
            },
            {
                "oracle": "冠羽、明眸、丰胸、长尾与细爪纤毫毕现，极富写生情趣。",
                "bronze": "金文鸟身丰润，长尾舒卷流畅，极具青铜纹饰美感。",
                "seal": "小篆线条符号化，鸟头与鸟身整合为连贯框架。",
                "clerical": "隶书笔势开张，鸟眼保留为一点，底部横画如栖木。",
                "regular": "楷书五笔灵动传神，顶部一撇如羽冠，胸中一点如明眸。",
            },
        ),
    })

    # 12. 象
    chars.append({
        "char": "象",
        "pinyins": ["xiàng"],
        "radical": "豕",
        "strokeCount": 11,
        "structure": "上下结构",
        "creationMethod": "象形",
        "category": "生灵万物",
        "coreMeaning": "象巨兽长鼻高卷、大耳粗足之形，引申为气象、万象。",
        "etymologyStory": "三千多年前的中原气候温暖湿润，河南（古称「豫」，正是「人牵象」之形）曾有成群亚洲象栖息！甲骨文的「象」字生动地刻画了大象最显著的特征——向上卷曲的长鼻子、宽大耳朵、圆滚身躯与短尾四足。因后来中原难见真象，韩非子留下了「人希见生象也，而得死象之骨，案其图以想其生也」的名言，这就是「想象」一词的由来！",
        "memoryTip": "高卷长鼻是大象，案图思象成「想象」。",
        "culturalQuote": {"text": "大象无形，大音希声。", "source": "先秦·《道德经》"},
        "commonWords": [
            {"word": "想象", "pinyin": "xiǎng xiàng", "meaning": "在头脑中构想出未曾亲见的形象与场景。", "example": "汉字字源激发了无限想象力。"},
            {"word": "气象", "pinyin": "qì xiàng", "meaning": "大气现象，亦指宏伟的格局与风貌。", "example": "盛唐气象雍容博大。"},
            {"word": "万象", "pinyin": "wàn xiàng", "meaning": "宇宙间包罗万有的景象。", "example": "一元复始，万象更新。"},
            {"word": "象征", "pinyin": "xiàng zhēng", "meaning": "用具体事物表达抽象意义。", "example": "青松象征坚贞不屈的品格。"},
        ],
        "idioms": [
            {"word": "万象更新", "pinyin": "wàn xiàng gēng xīn", "meaning": "世间一切事物焕然一新，呈现勃勃生机。"},
            {"word": "盲人摸象", "pinyin": "máng rén mō xiàng", "meaning": "比喻看问题以偏概全，没有把握全局。"},
            {"word": "气象万千", "pinyin": "qì xiàng wàn qiān", "meaning": "形容景象或事物宏伟壮丽、变化无穷。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_cubic("oracle", (72, 46), (40, 32), (38, 72), (66, 74)),
                    s_quad("oracle", (66, 50), (112, 34), (138, 66)),
                    s_quad("oracle", (66, 74), (82, 114), (132, 112)),
                    s_line("oracle", [(138, 66), (144, 116), (160, 146)], 0.8),
                    s_line("oracle", [(78, 112), (72, 160)], 0.85),
                    s_line("oracle", [(104, 114), (102, 160)], 0.85),
                    s_line("oracle", [(128, 114), (132, 160)], 0.85),
                ],
                "bronze": [
                    s_cubic("bronze", (76, 44), (42, 26), (40, 74), (72, 74)),
                    s_quad("bronze", (72, 48), (116, 36), (138, 70)),
                    s_quad("bronze", (72, 74), (84, 116), (136, 114)),
                    s_quad("bronze", (138, 70), (154, 112), (156, 152), 0.85),
                    s_line("bronze", [(82, 114), (76, 160)], 0.85),
                    s_line("bronze", [(124, 114), (126, 160)], 0.85),
                ],
                "seal": [
                    s_quad("seal", (96, 26), (76, 40), (66, 58), 0.85),
                    s_line("seal", [(88, 34), (126, 34), (114, 58)], 0.85),
                    *s_box("seal", 60, 60, 140, 92, 0.85),
                    s_line("seal", [(100, 60), (100, 92)], 0.8),
                    s_quad("seal", (96, 94), (112, 130), (100, 168), 0.9),
                    s_quad("seal", (98, 108), (74, 128), (50, 144), 0.8),
                    s_quad("seal", (102, 126), (76, 148), (54, 164), 0.8),
                    s_quad("seal", (108, 116), (132, 140), (158, 162), 0.85),
                ],
                "clerical": [
                    s_line("clerical", [(88, 24), (58, 56)], 0.85),
                    s_line("clerical", [(82, 34), (126, 34), (110, 58)], 0.85),
                    *s_box("clerical", 56, 60, 144, 92, 0.85),
                    s_line("clerical", [(100, 60), (100, 92)], 0.8),
                    s_quad("clerical", (96, 94), (112, 132), (96, 168), 0.9),
                    s_line("clerical", [(96, 106), (52, 136)], 0.82),
                    s_line("clerical", [(100, 124), (50, 158)], 0.82),
                    s_quad("clerical", (106, 116), (134, 142), (166, 164), 0.88),
                ],
                "regular": [
                    s_quad("regular", (88, 22), (76, 40), (56, 56), 0.85),
                    s_line("regular", [(82, 34), (126, 34), (110, 58)], 0.85),
                    *s_box("regular", 56, 60, 144, 92, 0.85),
                    s_line("regular", [(100, 60), (100, 92)], 0.8),
                    s_quad("regular", (96, 94), (114, 134), (96, 170), 0.92),
                    s_quad("regular", (96, 106), (76, 122), (50, 138), 0.82),
                    s_quad("regular", (100, 124), (76, 144), (48, 160), 0.82),
                    s_quad("regular", (106, 114), (134, 142), (166, 164), 0.88),
                ],
            },
            {
                "oracle": "向上卷曲的长鼻与粗壮四足惟妙惟肖，见证三千年前中原大象栖居史。",
                "bronze": "金文象鼻曲折遒劲，身躯更加厚实雄健。",
                "seal": "小篆由横立转为竖置，上部抽象为象鼻与象首，下部化作「豕」形躯足。",
                "clerical": "隶书扁框与下部弯钩撇捺基本定型，波磔分明。",
                "regular": "楷书十一笔错落有致，撇捺舒展如巨兽迈步，气象宏大。",
            },
        ),
    })

    # 13. 车
    chars.append({
        "char": "车",
        "pinyins": ["chē", "jū"],
        "radical": "车",
        "strokeCount": 4,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "器物建筑",
        "coreMeaning": "俯视古代双轮战车之形，车轮、车舆、车轴、车辕一目了然。",
        "etymologyStory": "甲骨文的「车」字是一张精准的古代工程俯视图！正中是方形的车厢（舆），一根长轴贯穿左右两个大车轮，前端伸出长长的车辕与驾马的横轭。金文开始为了书写省力，只保留中轴与单轮的简化画法；小篆将双轮横置变作竖置（繁体「車」的雏形）；现代楷书「车」承袭古人行草写法，以四笔干练线条留住了车轮与车轴的精魂。",
        "memoryTip": "古时俯视双轮车，中轴贯通变四笔。",
        "culturalQuote": {"text": "停车坐爱枫林晚，霜叶红于二月花。", "source": "唐·杜牧《山行》"},
        "commonWords": [
            {"word": "马车", "pinyin": "mǎ chē", "meaning": "以马拉动的古代交通工具。", "example": "青铜马车展现了秦代精湛铸造技艺。"},
            {"word": "车辙", "pinyin": "chē zhé", "meaning": "车轮轧出的痕迹。", "example": "古驿道上仍留有深深的车辙印。"},
            {"word": "风车", "pinyin": "fēng chē", "meaning": "借助风力旋转的机械或玩具。", "example": "山脊上白色风车随风缓缓转动。"},
            {"word": "列车", "pinyin": "liè chē", "meaning": "高速奔驰的现代轨道车组。", "example": "复兴号列车飞驰在祖国广袤大地。"},
        ],
        "idioms": [
            {"word": "车水马龙", "pinyin": "chē shuǐ mǎ lóng", "meaning": "车如流水、马似游龙，形容街市繁华热闹。"},
            {"word": "学富五车", "pinyin": "xué fù wǔ chē", "meaning": "读书多到可用五辆车装载，形容学识极其渊博。"},
            {"word": "轻车熟路", "pinyin": "qīng chē shú lù", "meaning": "驾轻便的车走熟悉的路，比喻经验丰富、驾轻就熟。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    *s_ring("oracle", 48, 100, 22, 28, 0.8),
                    *s_ring("oracle", 152, 100, 22, 28, 0.8),
                    s_line("oracle", [(28, 100), (172, 100)], 0.85),
                    *s_box("oracle", 80, 74, 120, 126, 0.8),
                    s_line("oracle", [(100, 32), (100, 166)], 0.85),
                    s_line("oracle", [(74, 34), (126, 34)], 0.8),
                ],
                "bronze": [
                    *s_ring("bronze", 52, 100, 20, 24, 0.85),
                    *s_ring("bronze", 148, 100, 20, 24, 0.85),
                    s_line("bronze", [(36, 100), (164, 100)], 0.85),
                    *s_box("bronze", 82, 74, 118, 126, 0.85),
                    s_line("bronze", [(100, 32), (100, 168)], 0.85),
                ],
                "seal": [
                    s_line("seal", [(52, 40), (148, 40)], 0.85),
                    s_line("seal", [(52, 158), (148, 158)], 0.85),
                    *s_box("seal", 64, 68, 136, 130, 0.85),
                    s_line("seal", [(64, 99), (136, 99)], 0.8),
                    s_line("seal", [(100, 26), (100, 174)], 0.9),
                ],
                "clerical": [
                    s_line("clerical", [(46, 54), (154, 54)]),
                    s_line("clerical", [(86, 32), (56, 108), (144, 104)]),
                    s_line("clerical", [(36, 138), (164, 138)]),
                    s_line("clerical", [(100, 72), (100, 172)]),
                ],
                "regular": [
                    s_line("regular", [(44, 54), (156, 54)]),
                    s_line("regular", [(88, 30), (54, 106), (142, 102)]),
                    s_line("regular", [(34, 136), (166, 136)]),
                    s_line("regular", [(100, 70), (100, 174)]),
                ],
            },
            {
                "oracle": "俯视双轮马车全貌：双轮、车轴、车厢、车辕与驾轭清晰可辨。",
                "bronze": "金文略去部分繁复绳轭，保留双轮与中轴车舆核心构造。",
                "seal": "小篆旋转为竖式结构，上下两横代表双轮，中框为车厢，中竖为车轴。",
                "clerical": "隶草融通，化繁就简，保留车轴中竖与横向轮舆轮廓。",
                "regular": "现代楷书四笔利落稳健，横画平行、中竖贯通，简洁如飞轮。",
            },
        ),
    })

    # 14. 门
    chars.append({
        "char": "门",
        "pinyins": ["mén"],
        "radical": "门",
        "strokeCount": 3,
        "structure": "独体字",
        "creationMethod": "象形",
        "category": "器物建筑",
        "coreMeaning": "象古代左右对称的双扇大门之形。",
        "etymologyStory": "古人区分极严：单扇门称「户」，双扇对开的大门才称「门」（《说文解字》：「门，闻也，从二户，象形」）。甲骨文的「门」字宛如一座古朴的院落双扇门，左右门框、门扇与顶部横梁一目了然。金文与小篆对称工整，极具建筑之美（即繁体「門」）；后世草书挥洒连写，演化出今日轻盈大方的三笔楷书「门」字。",
        "memoryTip": "单扇为户双为门，左右门框中间空。",
        "culturalQuote": {"text": "柴门闻犬吠，风雪夜归人。", "source": "唐·刘长卿《逢雪宿芙蓉山主人》"},
        "commonWords": [
            {"word": "门户", "pinyin": "mén hù", "meaning": "出入通道，也指重要咽喉要地。", "example": "打开通往三千年文字文明的门户。"},
            {"word": "龙门", "pinyin": "lóng mén", "meaning": "名胜石窟或喻指人生重要跃升。", "example": "洛阳龙门石窟雕刻气势恢宏。"},
            {"word": "城门", "pinyin": "chéng mén", "meaning": "古代城墙出入口的大门。", "example": "夕阳映照在巍峨的古城门楼上。"},
            {"word": "窍门", "pinyin": "qiào mén", "meaning": "解决问题的巧妙方法。", "example": "摸清字源规律，记汉字就有窍门。"},
        ],
        "idioms": [
            {"word": "开门见山", "pinyin": "kāi mén jiàn shān", "meaning": "比喻说话写文章直截了当，不绕弯子。"},
            {"word": "程门立雪", "pinyin": "chéng mén lì xuě", "meaning": "形容尊师重道、求学虔诚恳切。"},
            {"word": "门庭若市", "pinyin": "mén tíng ruò shì", "meaning": "门前庭院热闹得像集市，形容来访者极多。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_line("oracle", [(44, 42), (44, 166)]),
                    s_line("oracle", [(44, 42), (88, 42), (88, 128)]),
                    s_line("oracle", [(44, 86), (88, 86)], 0.8),
                    s_line("oracle", [(156, 42), (156, 166)]),
                    s_line("oracle", [(156, 42), (112, 42), (112, 128)]),
                    s_line("oracle", [(112, 86), (156, 86)], 0.8),
                ],
                "bronze": [
                    s_line("bronze", [(42, 40), (42, 166)]),
                    s_line("bronze", [(42, 40), (88, 40), (88, 118), (42, 118)], 0.88),
                    s_line("bronze", [(158, 40), (158, 166)]),
                    s_line("bronze", [(158, 40), (112, 40), (112, 118), (158, 118)], 0.88),
                ],
                "seal": [
                    s_line("seal", [(42, 38), (42, 168)]),
                    s_line("seal", [(42, 38), (88, 38), (88, 102), (42, 102)], 0.85),
                    s_line("seal", [(158, 38), (158, 168)]),
                    s_line("seal", [(158, 38), (112, 38), (112, 102), (158, 102)], 0.85),
                ],
                "clerical": [
                    blob(58, 40, 8, 11, -30),
                    s_line("clerical", [(48, 66), (48, 166)]),
                    s_line("clerical", [(82, 46), (152, 46), (152, 166), (132, 154)]),
                ],
                "regular": [
                    blob(58, 38, 7.5, 11, -32),
                    s_line("regular", [(48, 64), (48, 168)]),
                    s_line("regular", [(82, 44), (152, 44), (152, 168), (130, 152)]),
                ],
            },
            {
                "oracle": "左右两扇对开的大门并立，中间留出通透门缝。",
                "bronze": "金文门扇轮廓更厚重规整，彰显礼制建筑威仪。",
                "seal": "小篆呈完美轴对称双门格局，成为繁体「門」的直接源头。",
                "clerical": "吸收汉简行草简省笔法，将左侧门扇化为一点一竖。",
                "regular": "现代楷书三笔空灵开阔，左点呼应右折钩，宛如推门见景。",
            },
        ),
    })

    # 15. 明
    chars.append({
        "char": "明",
        "pinyins": ["míng"],
        "radical": "日",
        "strokeCount": 8,
        "structure": "左右结构",
        "creationMethod": "会意",
        "category": "人文会意",
        "coreMeaning": "日月同辉（或窗月交辉），会意光明澄澈。",
        "etymologyStory": "「明」是会意字的典范！商代甲骨文中常见两种绝美写法：一是「日」与「月」并列，白昼烈日当空、夜晚明月高悬，日月同辉便是无尽光明；二是「囧（雕花窗棂）」与「月」相合，象征皎洁月光照进窗棂，满室清辉。至秦代小篆与汉代隶书，最终定型为左「日」右「月」，简洁深刻地诠释了「光明」与「明智」的含义。",
        "memoryTip": "太阳月亮肩并肩，日月同辉照人间。",
        "culturalQuote": {"text": "山重水复疑无路，柳暗花明又一村。", "source": "宋·陆游《游山西村》"},
        "commonWords": [
            {"word": "文明", "pinyin": "wén míng", "meaning": "人类社会进步与文化昌明的状态。", "example": "汉字是中华文明绵延不绝的基因密码。"},
            {"word": "明朗", "pinyin": "míng lǎng", "meaning": "光线充足、清晰爽朗。", "example": "雨后初霁，天空分外明朗。"},
            {"word": "启明", "pinyin": "qǐ míng", "meaning": "黎明前东方闪耀的金星，象征启迪。", "example": "以科技之光照亮文化启明之路。"},
            {"word": "明月", "pinyin": "míng yuè", "meaning": "明亮洁净的月亮。", "example": "明月松间照，清泉石上流。"},
        ],
        "idioms": [
            {"word": "光明磊落", "pinyin": "guāng míng lěi luò", "meaning": "胸怀坦荡、正大光明，毫无私心杂念。"},
            {"word": "耳聪目明", "pinyin": "ěr cōng mù míng", "meaning": "听觉灵敏、视力清晰，形容头脑清醒敏锐。"},
            {"word": "明察秋毫", "pinyin": "míng chá qiū háo", "meaning": "眼力极佳能看清秋天鸟兽细毛，比喻洞察一切细节。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    *s_ring("oracle", 58, 98, 24, 28, 0.8),
                    blob(58, 98, 5.5, 5.5),
                    s_quad("oracle", (152, 40), (104, 98), (146, 158), 0.85),
                    s_quad("oracle", (152, 40), (132, 98), (146, 158), 0.85),
                    s_line("oracle", [(130, 90), (130, 108)], 0.7),
                ],
                "bronze": [
                    *s_ring("bronze", 58, 98, 24, 30, 0.85),
                    blob(58, 98, 6.5, 6.5),
                    s_quad("bronze", (156, 38), (104, 98), (150, 160), 0.88),
                    s_quad("bronze", (156, 38), (134, 98), (150, 160), 0.88),
                    s_line("bronze", [(132, 90), (132, 110)], 0.75),
                ],
                "seal": [
                    *s_ring("seal", 58, 96, 22, 36, 0.82),
                    s_line("seal", [(42, 96), (74, 96)], 0.75),
                    s_quad("seal", (154, 38), (108, 96), (144, 162), 0.85),
                    s_quad("seal", (154, 38), (136, 96), (144, 162), 0.85),
                    s_line("seal", [(124, 86), (140, 86)], 0.75),
                    s_line("seal", [(124, 112), (140, 112)], 0.75),
                ],
                "clerical": [
                    *s_box("clerical", 34, 52, 84, 140, 0.85),
                    s_line("clerical", [(36, 96), (82, 96)], 0.8),
                    s_quad("clerical", (110, 40), (110, 120), (94, 164), 0.88),
                    s_line("clerical", [(110, 42), (164, 42), (164, 162), (148, 152)], 0.88),
                    s_line("clerical", [(112, 82), (162, 82)], 0.8),
                    s_line("clerical", [(110, 118), (162, 118)], 0.8),
                ],
                "regular": [
                    *s_box("regular", 36, 48, 84, 142, 0.88),
                    s_line("regular", [(38, 94), (82, 94)], 0.82),
                    s_quad("regular", (110, 36), (110, 120), (94, 166), 0.9),
                    s_line("regular", [(110, 38), (162, 38), (162, 166), (146, 152)], 0.9),
                    s_line("regular", [(112, 78), (160, 78)], 0.82),
                    s_line("regular", [(110, 116), (160, 116)], 0.82),
                ],
            },
            {
                "oracle": "左日右月并列生辉，巧妙将两种自然天体组合成抽象的「光明」。",
                "bronze": "金文日月圆润饱满，彼此映照，构图庄重。",
                "seal": "小篆双部趋于修长匀称，左右重心协调统一。",
                "clerical": "隶书左日方正偏小，右月舒展高挑，左右避让得法。",
                "regular": "楷书左紧右展，日月相伴，清朗明快。",
            },
        ),
    })

    # 16. 休
    chars.append({
        "char": "休",
        "pinyins": ["xiū"],
        "radical": "亻",
        "strokeCount": 6,
        "structure": "左右结构",
        "creationMethod": "会意",
        "category": "人文会意",
        "coreMeaning": "人倚大树乘凉小憩，会意歇息、安宁、美善。",
        "etymologyStory": "炎炎夏日，农耕远行之人走到一棵枝繁叶茂的大树下，倚靠着树干歇脚纳凉，清风徐来，何等惬意！甲骨文的「休」字正是这样一幅充满生活气息的画面：左边是一个侧身而立的「人」，右边是一棵枝叶浓密的「木」。《说文解字》简明扼要地解释：「休，息止也，从人依木。」引申为休养、停歇，也引申为美善、喜庆（如「休戚与共」）。",
        "memoryTip": "行路之人靠大树，树荫乘凉便是「休」。",
        "culturalQuote": {"text": "语不惊人死不休。", "source": "唐·杜甫《江上值水如海势聊短述》"},
        "commonWords": [
            {"word": "休息", "pinyin": "xiū xī", "meaning": "暂停劳作，放松身心。", "example": "劳逸结合，适当休息更能激发灵感。"},
            {"word": "休养", "pinyin": "xiū yǎng", "meaning": "休息调养精力。", "example": "在幽静的山谷中休养生息。"},
            {"word": "休闲", "pinyin": "xiū xián", "meaning": "轻松自在的闲暇时光。", "example": "周末品茗读史，十分休闲惬意。"},
            {"word": "不休", "pinyin": "bù xiū", "meaning": "不停息、不止歇。", "example": "探索真理的脚步永不止休。"},
        ],
        "idioms": [
            {"word": "休戚与共", "pinyin": "xiū qī yǔ gòng", "meaning": "喜乐与忧愁共同承担，形容关系极为密切。"},
            {"word": "休养生息", "pinyin": "xiū yǎng shēng xī", "meaning": "减轻负担、安定生活，使元气逐渐恢复繁盛。"},
            {"word": "喋喋不休", "pinyin": "dié dié bù xiū", "meaning": "形容说话唠叨，没完没了。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_quad("oracle", (64, 48), (44, 102), (62, 160), 0.85),
                    s_quad("oracle", (54, 86), (34, 106), (32, 130), 0.8),
                    s_line("oracle", [(124, 34), (124, 164)], 0.85),
                    s_quad("oracle", (124, 78), (102, 70), (84, 48), 0.8),
                    s_quad("oracle", (124, 78), (146, 70), (164, 48), 0.8),
                    s_quad("oracle", (124, 120), (102, 128), (86, 156), 0.8),
                    s_quad("oracle", (124, 120), (146, 128), (162, 156), 0.8),
                ],
                "bronze": [
                    s_quad("bronze", (64, 46), (44, 102), (62, 162), 0.88),
                    s_quad("bronze", (54, 86), (34, 108), (32, 132), 0.82),
                    s_line("bronze", [(124, 34), (124, 166)], 0.88),
                    s_quad("bronze", (124, 80), (102, 72), (84, 52), 0.82),
                    s_quad("bronze", (124, 80), (146, 72), (164, 52), 0.82),
                    s_quad("bronze", (124, 122), (102, 130), (88, 158), 0.82),
                    s_quad("bronze", (124, 122), (146, 130), (160, 158), 0.82),
                ],
                "seal": [
                    s_quad("seal", (66, 38), (48, 86), (34, 120), 0.85),
                    s_line("seal", [(52, 82), (52, 164)], 0.85),
                    s_line("seal", [(122, 34), (122, 166)], 0.85),
                    s_quad("seal", (84, 72), (122, 92), (162, 72), 0.82),
                    s_quad("seal", (122, 92), (102, 130), (80, 160), 0.82),
                    s_quad("seal", (122, 92), (142, 130), (164, 160), 0.82),
                ],
                "clerical": [
                    s_quad("clerical", (68, 36), (52, 76), (30, 112), 0.88),
                    s_line("clerical", [(54, 76), (54, 166)], 0.88),
                    s_line("clerical", [(78, 76), (166, 76)], 0.88),
                    s_line("clerical", [(120, 32), (120, 166)], 0.88),
                    s_quad("clerical", (118, 78), (98, 122), (72, 154), 0.85),
                    s_quad("clerical", (122, 78), (144, 124), (170, 154), 0.85),
                ],
                "regular": [
                    s_quad("regular", (68, 32), (52, 74), (30, 110), 0.9),
                    s_line("regular", [(54, 74), (54, 168)], 0.9),
                    s_line("regular", [(78, 74), (166, 74)], 0.9),
                    s_line("regular", [(120, 28), (120, 170)], 0.9),
                    s_quad("regular", (118, 76), (98, 124), (70, 156), 0.88),
                    s_quad("regular", (122, 76), (144, 124), (170, 156), 0.88),
                ],
            },
            {
                "oracle": "一人静立于枝叶繁茂的大树旁，一幅生动的「树下乘凉图」。",
                "bronze": "金文人木相依、疏密得宜，颇有古拙温情。",
                "seal": "小篆左「人」演化为修长单人旁，右「木」线条婉转。",
                "clerical": "隶书左收右放，「木」字撇捺如树荫舒展。",
                "regular": "楷书六笔结构匀亭，左「亻」挺立，右「木」宽博。",
            },
        ),
    })

    # 17. 采
    chars.append({
        "char": "采",
        "pinyins": ["cǎi", "cài"],
        "radical": "爫",
        "strokeCount": 8,
        "structure": "上下结构",
        "creationMethod": "会意",
        "category": "人文会意",
        "coreMeaning": "一只手伸向枝头采摘果实，会意摘取、选取。",
        "etymologyStory": "甲骨文的「采」字记录了远古先民采集野果的动作：上方是一只指节张开向下抓握的手（即「爪」字），下方是一棵结满硕果的树木（「木」字，早期常在枝头点画果实）。古人借这个生动画面表达「摘取」之意，如《诗经》所咏「参差荇菜，左右采之」。后由采摘花果引申出「采风」「神采」「风采」等高雅词义。",
        "memoryTip": "一只小手（爫）伸树顶，轻轻摘下枝头果。",
        "culturalQuote": {"text": "采菊东篱下，悠然见南山。", "source": "东晋·陶渊明《饮酒》"},
        "commonWords": [
            {"word": "采风", "pinyin": "cǎi fēng", "meaning": "深入民间搜集歌谣、风俗与创作素材。", "example": "团队前往博物馆与古村落实地采风。"},
            {"word": "神采", "pinyin": "shén cǎi", "meaning": "人的精神面貌与风度光彩。", "example": "答辩现场队员们神采奕奕。"},
            {"word": "采摘", "pinyin": "cǎi zhāi", "meaning": "摘取花果或茶叶。", "example": "清明前后正是采摘春茶的好时节。"},
            {"word": "风采", "pinyin": "fēng cǎi", "meaning": "美好的仪态与精神风貌。", "example": "展现当代青年的创新风采。"},
        ],
        "idioms": [
            {"word": "兴高采烈", "pinyin": "xìng gāo cǎi liè", "meaning": "兴致高昂、神采焕发，形容非常高兴热烈。"},
            {"word": "博采众长", "pinyin": "bó cǎi zhòng cháng", "meaning": "广泛采纳众人的优点长处，融会贯通。"},
            {"word": "神采飞扬", "pinyin": "shén cǎi fēi yáng", "meaning": "形容精神饱满、容光焕发的样子。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_quad("oracle", (100, 26), (76, 40), (62, 68), 0.8),
                    s_line("oracle", [(100, 28), (100, 68)], 0.8),
                    s_quad("oracle", (100, 26), (124, 40), (138, 68), 0.8),
                    s_line("oracle", [(100, 78), (100, 170)], 0.85),
                    s_quad("oracle", (100, 108), (74, 102), (52, 82), 0.8),
                    s_quad("oracle", (100, 108), (126, 102), (148, 82), 0.8),
                    s_quad("oracle", (100, 134), (76, 144), (56, 166), 0.8),
                    s_quad("oracle", (100, 134), (124, 144), (144, 166), 0.8),
                ],
                "bronze": [
                    s_quad("bronze", (100, 26), (72, 42), (60, 70), 0.85),
                    s_line("bronze", [(100, 28), (100, 70)], 0.85),
                    s_quad("bronze", (100, 26), (128, 42), (140, 70), 0.85),
                    s_line("bronze", [(100, 82), (100, 170)], 0.88),
                    s_quad("bronze", (50, 96), (100, 114), (150, 96), 0.85),
                    s_quad("bronze", (100, 116), (76, 142), (54, 166), 0.85),
                    s_quad("bronze", (100, 116), (124, 142), (146, 166), 0.85),
                ],
                "seal": [
                    s_quad("seal", (134, 28), (94, 34), (62, 44), 0.85),
                    s_line("seal", [(68, 48), (64, 76)], 0.8),
                    s_line("seal", [(100, 46), (100, 76)], 0.8),
                    s_line("seal", [(132, 46), (136, 76)], 0.8),
                    s_line("seal", [(100, 84), (100, 170)], 0.88),
                    s_quad("seal", (46, 98), (100, 114), (154, 98), 0.85),
                    s_quad("seal", (100, 114), (74, 144), (48, 166), 0.85),
                    s_quad("seal", (100, 114), (126, 144), (152, 166), 0.85),
                ],
                "clerical": [
                    s_quad("clerical", (136, 26), (96, 36), (56, 44), 0.88),
                    s_line("clerical", [(64, 52), (72, 74)], 0.8),
                    s_line("clerical", [(98, 50), (102, 72)], 0.8),
                    s_line("clerical", [(140, 48), (126, 74)], 0.8),
                    s_line("clerical", [(40, 98), (160, 98)], 0.9),
                    s_line("clerical", [(100, 76), (100, 170)], 0.9),
                    s_quad("clerical", (98, 100), (74, 136), (38, 162), 0.88),
                    s_quad("clerical", (102, 100), (128, 136), (166, 162), 0.88),
                ],
                "regular": [
                    s_quad("regular", (136, 24), (96, 36), (54, 44), 0.88),
                    s_line("regular", [(62, 52), (70, 74)], 0.8),
                    s_line("regular", [(98, 50), (102, 72)], 0.8),
                    s_line("regular", [(142, 46), (126, 74)], 0.8),
                    s_line("regular", [(38, 98), (162, 98)], 0.9),
                    s_line("regular", [(100, 76), (100, 172)], 0.9),
                    s_quad("regular", (98, 100), (72, 138), (36, 164), 0.88),
                    s_quad("regular", (102, 100), (130, 138), (166, 164), 0.88),
                ],
            },
            {
                "oracle": "上部三指下探如巧手，下部大树枝叶舒展，活现手摘树果瞬间。",
                "bronze": "金文手掌浑厚、树冠舒朗，上下呼应紧凑。",
                "seal": "小篆上部定型为爪字头，下部为标准小篆「木」。",
                "clerical": "隶书上收下展，「木」字长横与撇捺如伞盖展开。",
                "regular": "楷书八笔上「爫」下「木」，重心平稳，清雅大方。",
            },
        ),
    })

    # 18. 好
    chars.append({
        "char": "好",
        "pinyins": ["hǎo", "hào"],
        "radical": "女",
        "strokeCount": 6,
        "structure": "左右结构",
        "creationMethod": "会意",
        "category": "人文会意",
        "coreMeaning": "女子怀抱幼子，会意母子相亲、人间至美。",
        "etymologyStory": "在中华先民眼中，世间最温暖美好的画面是什么？甲骨文的「好」字给出了答案：一位端庄温婉的母亲（「女」字，象跪坐敛手之形）与一个挥舞双臂的可爱婴孩（「子」字）并肩依偎在一起！母慈子孝、生生不息，正是人间之「好」。读作第三声 `hǎo` 时表美好、良善，读作第四声 `hào` 时则表喜爱、钟情（如「好学」）。",
        "memoryTip": "慈母身旁抱幼子，人间最暖便是「好」。",
        "culturalQuote": {"text": "窈窕淑女，君子好逑。", "source": "先秦·《诗经·关雎》"},
        "commonWords": [
            {"word": "美好", "pinyin": "měi hǎo", "meaning": "美丽、令人向往愉悦。", "example": "用数字技术守护中华美好文脉。"},
            {"word": "友好", "pinyin": "yǒu hǎo", "meaning": "亲近和睦、善意相待。", "example": "以汉字为桥，促进中外文化友好交流。"},
            {"word": "好学", "pinyin": "hào xué", "meaning": "勤奋喜爱学习。", "example": "敏而好学，不耻下问。"},
            {"word": "爱好", "pinyin": "ài hào", "meaning": "浓厚的兴趣与喜爱。", "example": "书法与篆刻是她多年坚持的爱好。"},
        ],
        "idioms": [
            {"word": "花好月圆", "pinyin": "huā hǎo yuè yuán", "meaning": "比喻生活美满幸福、团圆如意。"},
            {"word": "好学不倦", "pinyin": "hào xué bù juàn", "meaning": "喜爱学习，从不感到厌倦疲惫。"},
            {"word": "恰到好处", "pinyin": "qià dào hǎo chù", "meaning": "说话、办事或设计分寸拿捏得正好合适。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_quad("oracle", (68, 46), (48, 92), (76, 146), 0.82),
                    s_quad("oracle", (78, 76), (52, 108), (44, 152), 0.82),
                    s_line("oracle", [(38, 86), (86, 86)], 0.78),
                    *s_ring("oracle", 136, 52, 14, 14, 0.78),
                    s_line("oracle", [(110, 76), (162, 76)], 0.78),
                    s_line("oracle", [(136, 68), (136, 156)], 0.82),
                ],
                "bronze": [
                    s_quad("bronze", (66, 44), (46, 94), (78, 150), 0.85),
                    s_quad("bronze", (80, 74), (56, 114), (44, 154), 0.85),
                    s_line("bronze", [(36, 86), (88, 84)], 0.8),
                    *s_ring("bronze", 136, 52, 14, 14, 0.8),
                    s_quad("bronze", (110, 86), (136, 74), (162, 86), 0.8),
                    s_line("bronze", [(136, 68), (136, 158)], 0.85),
                ],
                "seal": [
                    s_quad("seal", (66, 40), (48, 96), (82, 150), 0.85),
                    s_quad("seal", (82, 70), (66, 118), (42, 158), 0.85),
                    s_line("seal", [(34, 84), (92, 80)], 0.8),
                    s_line("seal", [(114, 46), (156, 46), (134, 76)], 0.85),
                    s_quad("seal", (134, 76), (144, 122), (126, 164), 0.85),
                    s_line("seal", [(104, 102), (166, 102)], 0.82),
                ],
                "clerical": [
                    s_line("clerical", [(64, 36), (44, 108), (88, 146)], 0.88),
                    s_quad("clerical", (82, 68), (70, 124), (36, 162), 0.88),
                    s_line("clerical", [(32, 82), (96, 76)], 0.85),
                    s_line("clerical", [(108, 44), (158, 44), (134, 76)], 0.88),
                    s_quad("clerical", (134, 76), (144, 124), (124, 166), 0.88),
                    s_line("clerical", [(100, 102), (168, 102)], 0.88),
                ],
                "regular": [
                    s_line("regular", [(64, 34), (44, 108), (86, 148)], 0.88),
                    s_quad("regular", (82, 68), (70, 126), (36, 164), 0.88),
                    s_line("regular", [(32, 82), (94, 76)], 0.85),
                    s_line("regular", [(108, 42), (158, 42), (134, 76)], 0.88),
                    s_quad("regular", (134, 76), (144, 126), (124, 168), 0.88),
                    s_line("regular", [(100, 102), (168, 102)], 0.88),
                ],
            },
            {
                "oracle": "左为敛手跪坐之母，右为张臂欢呼之子，温情溢于甲骨。",
                "bronze": "金文线条圆润秀美，母子依偎之态更具亲和力。",
                "seal": "小篆将「子」的圆头化作连笔弯折，左右趋向规整对称。",
                "clerical": "隶书女字旁左收，右「子」横画平展，结构舒朗。",
                "regular": "楷书六笔温婉端庄，女旁提画呼应右子，流露东方和美气韵。",
            },
        ),
    })

    # 19. 安
    chars.append({
        "char": "安",
        "pinyins": ["ān"],
        "radical": "宀",
        "strokeCount": 6,
        "structure": "上下结构",
        "creationMethod": "会意",
        "category": "人文会意",
        "coreMeaning": "女子静坐于屋檐之下，会意安宁、平安、心安。",
        "etymologyStory": "甲骨文的「安」字宁静祥和：上方是一座遮风挡雨的房屋屋顶（即「宀」宝盖头），下方是一位端坐室内的女子（「女」字）。室外或风霜雨雪，而室内有家人守候灯火可亲，便是中国人内心最朴素的「安宁」与「平安」。从「安居乐业」到「心安理得」，一个「安」字道尽了东方人对稳固家园与内心平和的永恒向往。",
        "memoryTip": "屋顶（宀）之下有佳人，遮风挡雨保平「安」。",
        "culturalQuote": {"text": "此心安处是吾乡。", "source": "宋·苏轼《定风波》"},
        "commonWords": [
            {"word": "平安", "pinyin": "píng ān", "meaning": "没有事故和危险，平稳安康。", "example": "岁岁常欢愉，年年皆平安。"},
            {"word": "安宁", "pinyin": "ān níng", "meaning": "安定宁静，不受纷扰。", "example": "古镇清晨格外清幽安宁。"},
            {"word": "长安", "pinyin": "cháng ān", "meaning": "古都西安旧称，亦寓长治久安。", "example": "春风得意马蹄疾，一日看尽长安花。"},
            {"word": "心安", "pinyin": "xīn ān", "meaning": "内心坦然平静。", "example": "尽己所能，便觉坦荡心安。"},
        ],
        "idioms": [
            {"word": "安居乐业", "pinyin": "ān jū lè yè", "meaning": "安定地居住生活，愉快地从事自己的事业。"},
            {"word": "居安思危", "pinyin": "jū ān sī wēi", "meaning": "处在安稳环境时仍能想到潜在风险，防患未然。"},
            {"word": "随遇而安", "pinyin": "suí yù ér ān", "meaning": "无论身处何种环境都能坦然适应、安然自得。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_line("oracle", [(42, 74), (100, 34), (158, 74)], 0.88),
                    s_quad("oracle", (100, 74), (72, 114), (112, 158), 0.85),
                    s_quad("oracle", (118, 96), (92, 134), (66, 164), 0.85),
                    s_line("oracle", [(56, 112), (144, 112)], 0.8),
                ],
                "bronze": [
                    s_line("bronze", [(40, 76), (40, 56), (100, 32), (160, 56), (160, 76)], 0.9),
                    s_quad("bronze", (98, 74), (72, 118), (118, 160), 0.88),
                    s_quad("bronze", (120, 96), (94, 136), (62, 166), 0.88),
                    s_line("bronze", [(52, 114), (148, 114)], 0.85),
                ],
                "seal": [
                    s_line("seal", [(100, 26), (100, 44)], 0.85),
                    s_quad("seal", (42, 78), (46, 46), (100, 46), 0.88),
                    s_quad("seal", (158, 78), (154, 46), (100, 46), 0.88),
                    s_quad("seal", (96, 72), (72, 116), (132, 160), 0.88),
                    s_quad("seal", (126, 94), (104, 138), (58, 166), 0.88),
                    s_line("seal", [(46, 112), (154, 112)], 0.85),
                ],
                "clerical": [
                    blob(100, 34, 7.5, 11, -18),
                    s_line("clerical", [(46, 56), (38, 82)], 0.88),
                    s_line("clerical", [(46, 56), (156, 56), (144, 80)], 0.9),
                    s_line("clerical", [(96, 74), (70, 126), (142, 164)], 0.9),
                    s_quad("clerical", (130, 98), (106, 144), (50, 168), 0.9),
                    s_line("clerical", [(34, 112), (168, 112)], 0.92),
                ],
                "regular": [
                    blob(100, 32, 7, 11, -20),
                    s_line("regular", [(46, 54), (38, 80)], 0.88),
                    s_line("regular", [(46, 54), (156, 54), (144, 78)], 0.9),
                    s_line("regular", [(96, 72), (70, 126), (144, 166)], 0.92),
                    s_quad("regular", (130, 96), (106, 144), (48, 168), 0.92),
                    s_line("regular", [(34, 110), (168, 110)], 0.94),
                ],
            },
            {
                "oracle": "人字形屋顶覆盖之下，一位女子安坐室内，画意宁静温润。",
                "bronze": "金文屋檐线条加宽垂落，庇护之感更为强烈。",
                "seal": "小篆屋顶演变为宝盖头圆弧，下方「女」字对称舒展。",
                "clerical": "隶书宝盖平直，下部「女」字长横波磔宽展托住全字。",
                "regular": "楷书六笔上覆下承，长横如稳健基石，端庄安详。",
            },
        ),
    })

    # 20. 家
    chars.append({
        "char": "家",
        "pinyins": ["jiā", "jie"],
        "radical": "宀",
        "strokeCount": 10,
        "structure": "上下结构",
        "creationMethod": "会意",
        "category": "人文会意",
        "coreMeaning": "屋宇之下蓄养猪豕，象征先民告别迁徙、定居安家。",
        "etymologyStory": "为什么「家」字上面是屋顶（宀），下面却是一头猪（豕）？这背后藏着中华农耕文明的伟大转折！远古游牧狩猎时期居无定所；当先民学会定居农耕，便在房屋下层圈养猪豕——猪是定居生活与丰衣足食的重要标志，有屋有豕，才算真正扎根成了「家」。三千年来，「家」承载了中国人最深沉的血脉亲情与「家国天下」的情怀。",
        "memoryTip": "屋顶（宀）下面养小猪（豕），有房有粮成了「家」。",
        "culturalQuote": {"text": "烽火连三月，家书抵万金。", "source": "唐·杜甫《春望》"},
        "commonWords": [
            {"word": "家园", "pinyin": "jiā yuán", "meaning": "家庭与故园，泛指赖以生存的美好故土。", "example": "共同守护我们的文化与生态家园。"},
            {"word": "国家", "pinyin": "guó jiā", "meaning": "由千万小家汇聚而成的家国共同体。", "example": "家是最小国，国是千万家。"},
            {"word": "家风", "pinyin": "jiā fēng", "meaning": "一个家庭世代传承的优良风尚。", "example": "诗书传家，培育淳厚家风。"},
            {"word": "故乡", "pinyin": "gù xiāng", "meaning": "出生与成长的家乡。", "example": "一纸家书寄托游子对故乡的思念。"},
        ],
        "idioms": [
            {"word": "家喻户晓", "pinyin": "jiā yù hù xiǎo", "meaning": "家家户户都知道，形容流传极为广泛。"},
            {"word": "四海为家", "pinyin": "sì hǎi wéi jiā", "meaning": "志在四方，无论走到哪里都能安身立业。"},
            {"word": "白手起家", "pinyin": "bái shǒu qǐ jiā", "meaning": "形容没有基础凭借自身奋斗开创一番事业。"},
        ],
        "stages": make_stages(
            {
                "oracle": [
                    s_line("oracle", [(40, 74), (100, 32), (160, 74)], 0.88),
                    s_line("oracle", [(100, 74), (100, 158)], 0.85),
                    s_quad("oracle", (100, 86), (76, 102), (66, 126), 0.8),
                    s_quad("oracle", (100, 106), (76, 126), (68, 154), 0.8),
                    s_quad("oracle", (100, 88), (124, 104), (134, 128), 0.8),
                    s_quad("oracle", (100, 114), (126, 134), (138, 158), 0.8),
                ],
                "bronze": [
                    s_line("bronze", [(38, 76), (38, 54), (100, 30), (162, 54), (162, 76)], 0.9),
                    s_quad("bronze", (100, 74), (112, 118), (96, 162), 0.88),
                    s_quad("bronze", (96, 86), (74, 104), (62, 126), 0.82),
                    s_quad("bronze", (100, 110), (74, 132), (58, 156), 0.82),
                    s_quad("bronze", (104, 104), (130, 130), (148, 158), 0.85),
                ],
                "seal": [
                    s_line("seal", [(100, 24), (100, 44)], 0.85),
                    s_quad("seal", (40, 74), (44, 44), (100, 44), 0.88),
                    s_quad("seal", (160, 74), (156, 44), (100, 44), 0.88),
                    s_line("seal", [(60, 78), (140, 78)], 0.82),
                    s_quad("seal", (96, 80), (112, 126), (94, 168), 0.88),
                    s_quad("seal", (98, 94), (74, 112), (52, 126), 0.8),
                    s_quad("seal", (102, 114), (76, 138), (50, 158), 0.8),
                    s_quad("seal", (108, 108), (132, 138), (158, 162), 0.85),
                ],
                "clerical": [
                    blob(100, 30, 7, 10, -18),
                    s_line("clerical", [(44, 52), (36, 76)], 0.85),
                    s_line("clerical", [(44, 52), (156, 52), (144, 74)], 0.88),
                    s_line("clerical", [(58, 78), (142, 78)], 0.85),
                    s_quad("clerical", (96, 80), (114, 128), (94, 170), 0.9),
                    s_quad("clerical", (96, 94), (74, 112), (50, 126), 0.82),
                    s_quad("clerical", (102, 114), (76, 140), (46, 160), 0.82),
                    s_line("clerical", [(144, 92), (114, 116)], 0.8),
                    s_quad("clerical", (108, 110), (136, 142), (168, 164), 0.88),
                ],
                "regular": [
                    blob(100, 28, 7, 10, -20),
                    s_line("regular", [(44, 50), (36, 76)], 0.85),
                    s_line("regular", [(44, 50), (156, 50), (144, 74)], 0.88),
                    s_line("regular", [(58, 78), (142, 78)], 0.85),
                    s_quad("regular", (96, 80), (114, 128), (94, 170), 0.9),
                    s_quad("regular", (96, 94), (74, 112), (48, 126), 0.82),
                    s_quad("regular", (102, 114), (74, 140), (46, 160), 0.82),
                    s_line("regular", [(146, 90), (114, 116)], 0.82),
                    s_quad("regular", (108, 110), (136, 142), (168, 164), 0.9),
                ],
            },
            {
                "oracle": "高耸屋顶下绘有一头猪豕，记录中华先民农耕定居的文明起点。",
                "bronze": "金文屋檐宽博，下方豕形逐渐线条化并显露弯钩脊背。",
                "seal": "小篆屋顶化作宝盖弧线，豕部横画与撇捺对称齐整。",
                "clerical": "隶书宝盖扁阔，下部多撇平斜呼应，右捺波磔飞扬。",
                "regular": "楷书十笔上盖下稳、撇捺舒张，尽显家室安稳之气度。",
            },
        ),
    })

    return chars


def main() -> None:
    characters = build_characters()
    pack = {
        "packId": "curated_core",
        "title": "典藏核心字库（二十字）",
        "version": "1.0.0",
        "characters": characters,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(pack, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[OK] 成功生成 {len(characters)} 个精选典藏汉字 -> {OUT_PATH}")


if __name__ == "__main__":
    main()
