import { describe, expect, test } from 'vitest';
import { clampZoom, fitScale, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from './zoom';

describe('clampZoom', () => {
  test('keeps zoom within the allowed range', () => {
    expect(clampZoom(0.1)).toBe(ZOOM_MIN);
    expect(clampZoom(9)).toBe(ZOOM_MAX);
  });
  test('rounds away floating-point drift from repeated steps', () => {
    expect(clampZoom(1 + ZOOM_STEP + ZOOM_STEP + ZOOM_STEP)).toBe(1.6);
  });
});

describe('fitScale', () => {
  const LETTER = { width: 612, height: 792 };
  test('fits a tall page by height in a wide box', () => {
    expect(fitScale({ width: 1200, height: 814 }, LETTER, 22)).toBeCloseTo(1, 5);
  });
  test('fits by width in a narrow box', () => {
    expect(fitScale({ width: 328, height: 2000 }, LETTER, 22)).toBeCloseTo(0.5, 5);
  });
  test('never returns zero or negative for tiny boxes', () => {
    expect(fitScale({ width: 0, height: 0 }, LETTER, 22)).toBeGreaterThan(0);
  });
});
