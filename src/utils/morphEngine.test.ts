import { describe, expect, it } from 'vitest';
import { compileMorphTimeline, mixHexColor } from './morphEngine';
import type { ScriptStage } from '../types/hanzi';

const MOCK_STAGES: ScriptStage[] = [
  {
    id: 'oracle',
    name: '甲骨文',
    dynasty: '商代晚期',
    yearLabel: '约前1300年',
    medium: '龟甲兽骨',
    accentColor: '#9A7B4F',
    svgPaths: [
      'M 60 40 L 140 40 L 140 160 L 60 160 Z',
      'M 90 90 L 110 90 L 110 110 L 90 110 Z',
    ],
    evolutionNote: '商代字形',
  },
  {
    id: 'bronze',
    name: '金文',
    dynasty: '西周',
    yearLabel: '约前1046年',
    medium: '青铜礼器',
    accentColor: '#3A6B5C',
    svgPaths: [
      'M 55 35 L 145 35 L 145 165 L 55 165 Z',
      'M 85 92 L 115 92 L 115 108 L 85 108 Z',
      'M 70 120 L 130 120 L 130 132 L 70 132 Z',
    ],
    evolutionNote: '西周字形',
  },
  {
    id: 'regular',
    name: '楷书',
    dynasty: '魏晋至今',
    yearLabel: '公元220年+',
    medium: '宣纸雕版',
    accentColor: '#1F1C18',
    svgPaths: ['M 50 30 L 150 30 L 150 170 L 50 170 Z'],
    evolutionNote: '现代楷书',
  },
];

describe('morphEngine', () => {
  it('samples valid SVG paths across full progress range [0, 1] including path count changes', () => {
    const timeline = compileMorphTimeline(MOCK_STAGES);
    const checkpoints = [0, 0.125, 0.25, 0.5, 0.75, 0.875, 1];

    for (const p of checkpoints) {
      const frame = timeline.sample(p);
      expect(frame.paths.length).toBeGreaterThan(0);
      for (const d of frame.paths) {
        expect(d.trim().startsWith('M')).toBe(true);
        expect(d).not.toContain('NaN');
      }
      expect(frame.blendedColor.startsWith('rgb(')).toBe(true);
    }
  });

  it('supports dynamic dynasty starting points (e.g. starting from Qin Seal Script)', () => {
    const sealStartStages: ScriptStage[] = [
      {
        id: 'seal',
        name: '小篆',
        dynasty: '秦代统一',
        yearLabel: '前221年',
        medium: '秦刻石简',
        accentColor: '#2C2A29',
        svgPaths: ['M 60 40 L 140 40 L 140 160 L 60 160 Z'],
        evolutionNote: '秦小篆',
      },
      {
        id: 'regular',
        name: '楷书',
        dynasty: '魏晋至今',
        yearLabel: '公元220年+',
        medium: '宣纸雕版',
        accentColor: '#1F1C18',
        svgPaths: ['M 50 30 L 150 30 L 150 170 L 50 170 Z'],
        evolutionNote: '现代楷书',
      },
    ];
    const timeline = compileMorphTimeline(sealStartStages);
    expect(timeline.sample(0).timelineYear).toBe('前221年');
    expect(timeline.sample(0).activeStage.id).toBe('seal');
    expect(timeline.sample(1).activeStage.id).toBe('regular');
  });

  it('clamps out-of-range progress safely', () => {
    const timeline = compileMorphTimeline(MOCK_STAGES);
    expect(timeline.sample(-0.5).activeStage.id).toBe('oracle');
    expect(timeline.sample(1.5).activeStage.id).toBe('regular');
  });

  it('blends hex colors accurately', () => {
    expect(mixHexColor('#000000', '#ffffff', 0.5)).toBe('rgb(128, 128, 128)');
  });
});
