declare module 'flubber' {
  export interface FlubberOptions {
    maxSegmentLength?: number;
    string?: boolean;
    single?: boolean;
  }

  export type PathInterpolator = (t: number) => string;

  export function interpolate(
    fromShape: string,
    toShape: string,
    options?: FlubberOptions
  ): PathInterpolator;

  export function combine(
    fromShapes: string[],
    toShape: string,
    options?: FlubberOptions
  ): PathInterpolator;

  export function separate(
    fromShape: string,
    toShapes: string[],
    options?: FlubberOptions
  ): PathInterpolator;

  export function interpolateAll(
    fromShapes: string[],
    toShapes: string[],
    options?: FlubberOptions
  ): PathInterpolator[];
}
