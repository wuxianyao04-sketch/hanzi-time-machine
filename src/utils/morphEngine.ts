import { combine, interpolate, separate, type PathInterpolator } from 'flubber';
import type { ScriptEraId, ScriptStage } from '../types/hanzi';

export interface MorphFrame {
  paths: string[];
  activeIndex: number;
  fromIndex: number;
  toIndex: number;
  localT: number;
  activeStage: ScriptStage;
  fromStage: ScriptStage;
  toStage: ScriptStage;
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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return [
    Number.isNaN(r) ? 31 : r,
    Number.isNaN(g) ? 28 : g,
    Number.isNaN(b) ? 24 : b,
  ];
}

export function mixHexColor(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHexColor(a);
  const [r2, g2, b2] = parseHexColor(b);
  const k = clamp(t, 0, 1);
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const bl = Math.round(b1 + (b2 - b1) * k);
  return `rgb(${r}, ${g}, ${bl})`;
}

function formatYear(year: number): string {
  const rounded = Math.round(year);
  if (rounded < 0) {
    return `约公元前 ${Math.abs(rounded)} 年`;
  }
  return `公元 ${rounded} 年至今`;
}

function estimateCentroid(pathD: string): [number, number] {
  const nums = pathD.match(/-?\d+(\.\d+)?/g);
  if (!nums || nums.length < 2) {
    return [100, 100];
  }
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
  if (count === 0) return [100, 100];
  return [sx / count, sy / count];
}

function distSq(a: [number, number], b: [number, number]): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy;
}

function safeInterpolate(fromPath: string, toPath: string): PathInterpolator {
  try {
    return interpolate(fromPath, toPath, { maxSegmentLength: 4 });
  } catch {
    return (t: number) => (t < 0.5 ? fromPath : toPath);
  }
}

function safeCombine(fromPaths: string[], toPath: string): PathInterpolator {
  if (fromPaths.length === 1) {
    return safeInterpolate(fromPaths[0], toPath);
  }
  try {
    return combine(fromPaths, toPath, { maxSegmentLength: 5, single: true });
  } catch {
    return (t: number) => (t < 0.5 ? fromPaths[0] : toPath);
  }
}

function safeSeparate(fromPath: string, toPaths: string[]): PathInterpolator {
  if (toPaths.length === 1) {
    return safeInterpolate(fromPath, toPaths[0]);
  }
  try {
    return separate(fromPath, toPaths, { maxSegmentLength: 5, single: true });
  } catch {
    return (t: number) => (t < 0.5 ? fromPath : toPaths[0]);
  }
}

function buildSegmentInterpolators(fromPaths: string[], toPaths: string[]): PathInterpolator[] {
  const validFrom = fromPaths.filter((p) => typeof p === 'string' && p.trim().length > 0);
  const validTo = toPaths.filter((p) => typeof p === 'string' && p.trim().length > 0);

  if (validFrom.length === 0 || validTo.length === 0) {
    const fallback = validTo.length > 0 ? validTo : validFrom;
    return fallback.map((p) => () => p);
  }

  const fromCentroids = validFrom.map(estimateCentroid);
  const toCentroids = validTo.map(estimateCentroid);

  if (validFrom.length >= validTo.length) {
    const groups: string[][] = validTo.map(() => []);
    const usedFrom = new Set<number>();

    for (let ti = 0; ti < validTo.length; ti++) {
      let bestFi = -1;
      let bestD = Infinity;
      for (let fi = 0; fi < validFrom.length; fi++) {
        if (usedFrom.has(fi)) continue;
        const d = distSq(fromCentroids[fi], toCentroids[ti]);
        if (d < bestD) {
          bestD = d;
          bestFi = fi;
        }
      }
      if (bestFi >= 0) {
        usedFrom.add(bestFi);
        groups[ti].push(validFrom[bestFi]);
      }
    }

    for (let fi = 0; fi < validFrom.length; fi++) {
      if (usedFrom.has(fi)) continue;
      let bestTi = 0;
      let bestD = Infinity;
      for (let ti = 0; ti < validTo.length; ti++) {
        const d = distSq(fromCentroids[fi], toCentroids[ti]);
        if (d < bestD) {
          bestD = d;
          bestTi = ti;
        }
      }
      groups[bestTi].push(validFrom[fi]);
    }

    return groups.map((srcList, ti) => safeCombine(srcList, validTo[ti]));
  }

  const targetGroups: string[][] = validFrom.map(() => []);
  const usedTo = new Set<number>();

  for (let fi = 0; fi < validFrom.length; fi++) {
    let bestTi = -1;
    let bestD = Infinity;
    for (let ti = 0; ti < validTo.length; ti++) {
      if (usedTo.has(ti)) continue;
      const d = distSq(fromCentroids[fi], toCentroids[ti]);
      if (d < bestD) {
        bestD = d;
        bestTi = ti;
      }
    }
    if (bestTi >= 0) {
      usedTo.add(bestTi);
      targetGroups[fi].push(validTo[bestTi]);
    }
  }

  for (let ti = 0; ti < validTo.length; ti++) {
    if (usedTo.has(ti)) continue;
    let bestFi = 0;
    let bestD = Infinity;
    for (let fi = 0; fi < validFrom.length; fi++) {
      const d = distSq(fromCentroids[fi], toCentroids[ti]);
      if (d < bestD) {
        bestD = d;
        bestFi = fi;
      }
    }
    targetGroups[bestFi].push(validTo[ti]);
  }

  return targetGroups.map((dstList, fi) => safeSeparate(validFrom[fi], dstList));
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
          fromIndex: 0,
          toIndex: 0,
          localT: 0,
          activeStage: stages[0],
          fromStage: stages[0],
          toStage: stages[0],
          blendedColor: stages[0].accentColor,
          timelineYear: stages[0].yearLabel,
        };
      }

      const scaled = progress * segmentCount;
      const fromIndex = Math.min(Math.floor(scaled), segmentCount - 1);
      const toIndex = Math.min(fromIndex + 1, stages.length - 1);
      const localT = clamp(scaled - fromIndex, 0, 1);
      const easedT = easeInOutCubic(localT);

      let paths: string[];
      if (localT <= 0.002) {
        paths = stages[fromIndex].svgPaths;
      } else if (localT >= 0.998) {
        paths = stages[toIndex].svgPaths;
      } else {
        const interpolators = segmentInterpolators[fromIndex];
        paths = interpolators.map((fn) => fn(easedT));
      }

      const activeIndex = localT < 0.5 ? fromIndex : toIndex;
      const blendedColor = mixHexColor(
        stages[fromIndex].accentColor,
        stages[toIndex].accentColor,
        localT
      );

      // 动态朝代起点：按当前阶段真实 era.id 映射年份，不再硬编码从商代开始
      const y0 = ERA_YEAR_MAP[stages[fromIndex].id] ?? -221;
      const y1 = ERA_YEAR_MAP[stages[toIndex].id] ?? 220;
      const currentYear = y0 + (y1 - y0) * localT;

      return {
        paths,
        activeIndex,
        fromIndex,
        toIndex,
        localT,
        activeStage: stages[activeIndex],
        fromStage: stages[fromIndex],
        toStage: stages[toIndex],
        blendedColor,
        timelineYear:
          progress >= 0.99
            ? stages[stages.length - 1].yearLabel
            : progress <= 0.01
              ? stages[0].yearLabel
              : formatYear(currentYear),
      };
    },
  };
}
