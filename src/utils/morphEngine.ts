import { combine, interpolate, separate, type PathInterpolator } from 'flubber';
import type { ScriptEraId, ScriptStage } from '../types/hanzi';

export interface MorphFrame {
  paths: string[];
  activeIndex: number;
  activeStage: ScriptStage;
  blendedColor: string;
  timelineYear: string;
}

export interface CompiledMorphTimeline {
  stages: ScriptStage[];
  sample: (progress: number) => MorphFrame;
}

const ERA_YEAR_MAP: Record<ScriptEraId, number> = {
  oracle: -1300,
  bronze: -1046,
  seal: -221,
  clerical: -202,
  regular: 220,
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean.replace(/./g, (c) => c + c)
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return [Number.isNaN(r) ? 31 : r, Number.isNaN(g) ? 28 : g, Number.isNaN(b) ? 24 : b];
}

export function mixHexColor(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHexColor(a);
  const [r2, g2, b2] = parseHexColor(b);
  const k = clamp(t, 0, 1);
  return `rgb(${Math.round(r1 + (r2 - r1) * k)}, ${Math.round(g1 + (g2 - g1) * k)}, ${Math.round(b1 + (b2 - b1) * k)})`;
}

function formatYear(year: number): string {
  const rounded = Math.round(year);
  return rounded < 0 ? `约公元前 ${Math.abs(rounded)} 年` : `公元 ${rounded} 年至今`;
}

function estimateCentroid(pathD: string): [number, number] {
  const nums = pathD.match(/-?\d+(\.\d+)?/g);
  if (!nums || nums.length < 2) return [100, 100];
  let sx = 0;
  let sy = 0;
  let count = 0;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = Number(nums[i]);
    const y = Number(nums[i + 1]);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      sx += x;
      sy += y;
      count += 1;
    }
  }
  return count > 0 ? [sx / count, sy / count] : [100, 100];
}

const distSq = (a: [number, number], b: [number, number]) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

/** 将较多路径集合按质心最近邻分组映射到较少路径集合，保证每组至少 1 条路径。 */
function groupByNearestCentroid(many: string[], few: string[]): string[][] {
  const manyC = many.map(estimateCentroid);
  const fewC = few.map(estimateCentroid);
  const groups: string[][] = few.map(() => []);
  const used = new Set<number>();

  for (let fi = 0; fi < few.length; fi++) {
    let bestMi = 0;
    let bestD = Infinity;
    for (let mi = 0; mi < many.length; mi++) {
      if (used.has(mi)) continue;
      const d = distSq(manyC[mi], fewC[fi]);
      if (d < bestD) {
        bestD = d;
        bestMi = mi;
      }
    }
    used.add(bestMi);
    groups[fi].push(many[bestMi]);
  }

  for (let mi = 0; mi < many.length; mi++) {
    if (used.has(mi)) continue;
    let bestFi = 0;
    let bestD = Infinity;
    for (let fi = 0; fi < few.length; fi++) {
      const d = distSq(manyC[mi], fewC[fi]);
      if (d < bestD) {
        bestD = d;
        bestFi = fi;
      }
    }
    groups[bestFi].push(many[mi]);
  }

  return groups;
}

function safeMorph(from: string[], to: string[]): PathInterpolator {
  try {
    if (from.length === 1 && to.length === 1) {
      return interpolate(from[0], to[0], { maxSegmentLength: 4 });
    }
    if (to.length === 1) {
      return combine(from, to[0], { maxSegmentLength: 5, single: true });
    }
    return separate(from[0], to, { maxSegmentLength: 5, single: true });
  } catch {
    return (t: number) => (t < 0.5 ? from[0] : to[0]);
  }
}

function buildSegmentInterpolators(fromPaths: string[], toPaths: string[]): PathInterpolator[] {
  const validFrom = fromPaths.filter((p) => typeof p === 'string' && p.trim().length > 0);
  const validTo = toPaths.filter((p) => typeof p === 'string' && p.trim().length > 0);

  if (validFrom.length === 0 || validTo.length === 0) {
    return (validTo.length > 0 ? validTo : validFrom).map((p) => () => p);
  }

  if (validFrom.length >= validTo.length) {
    const groups = groupByNearestCentroid(validFrom, validTo);
    return groups.map((srcList, ti) => safeMorph(srcList, [validTo[ti]]));
  }

  const groups = groupByNearestCentroid(validTo, validFrom);
  return groups.map((dstList, fi) => safeMorph([validFrom[fi]], dstList));
}

export function compileMorphTimeline(stages: ScriptStage[]): CompiledMorphTimeline {
  const segmentCount = Math.max(1, stages.length - 1);
  const segmentInterpolators: PathInterpolator[][] = [];

  for (let i = 0; i < stages.length - 1; i++) {
    segmentInterpolators.push(
      buildSegmentInterpolators(stages[i].svgPaths, stages[i + 1].svgPaths)
    );
  }

  return {
    stages,
    sample(rawProgress: number): MorphFrame {
      const progress = clamp(rawProgress, 0, 1);
      if (stages.length === 1) {
        return {
          paths: stages[0].svgPaths,
          activeIndex: 0,
          activeStage: stages[0],
          blendedColor: stages[0].accentColor,
          timelineYear: stages[0].yearLabel,
        };
      }

      const scaled = progress * segmentCount;
      const fromIndex = Math.min(Math.floor(scaled), segmentCount - 1);
      const toIndex = Math.min(fromIndex + 1, stages.length - 1);
      const localT = clamp(scaled - fromIndex, 0, 1);
      const easedT = easeInOutCubic(localT);

      const paths =
        localT <= 0.002
          ? stages[fromIndex].svgPaths
          : localT >= 0.998
            ? stages[toIndex].svgPaths
            : segmentInterpolators[fromIndex].map((fn) => fn(easedT));

      const activeIndex = localT < 0.5 ? fromIndex : toIndex;
      const y0 = ERA_YEAR_MAP[stages[fromIndex].id] ?? -221;
      const y1 = ERA_YEAR_MAP[stages[toIndex].id] ?? 220;

      return {
        paths,
        activeIndex,
        activeStage: stages[activeIndex],
        blendedColor: mixHexColor(stages[fromIndex].accentColor, stages[toIndex].accentColor, localT),
        timelineYear:
          progress >= 0.99
            ? stages[stages.length - 1].yearLabel
            : progress <= 0.01
              ? stages[0].yearLabel
              : formatYear(y0 + (y1 - y0) * localT),
      };
    },
  };
}
