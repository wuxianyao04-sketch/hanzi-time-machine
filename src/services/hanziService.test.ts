import { describe, expect, it } from 'vitest';
import { buildLocalFallbackCharacter, extractFirstChineseChar } from './hanziService';

describe('hanziService', () => {
  it('extracts the first CJK character from mixed text', () => {
    expect(extractFirstChineseChar('hello 汉字时光机 123')).toBe('汉');
    expect(extractFirstChineseChar('abc 123 !@#')).toBeNull();
  });

  it('builds L2 fallback entry with accurate pinyin and dynamic clerical-to-regular stages', () => {
    const entry = buildLocalFallbackCharacter('梦');
    expect(entry.char).toBe('梦');
    expect(entry.source).toBe('local');
    expect(entry.pinyins.length).toBeGreaterThan(0);
    expect(entry.pinyins[0]).toBe('mèng');
    expect(entry.originEra).toBe('clerical');
    expect(entry.stages?.map((s) => s.id)).toEqual(['clerical', 'regular']);
  });

  it('detects polyphones on L2 fallback characters', () => {
    const entry = buildLocalFallbackCharacter('乐');
    expect(entry.pinyins.length).toBeGreaterThanOrEqual(2);
  });
});
