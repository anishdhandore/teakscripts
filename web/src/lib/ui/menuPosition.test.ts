import { describe, expect, test } from 'vitest';
import { menuPosition } from './menuPosition';

const viewport = { width: 1000, height: 800 };
const menu = { width: 200, height: 240 };

describe('menuPosition', () => {
  test('opens at the pointer when there is room', () => {
    expect(menuPosition({ x: 100, y: 100 }, menu, viewport)).toEqual({ left: 100, top: 100 });
  });
  test('flips left and up when it would run off the right or bottom edge', () => {
    expect(menuPosition({ x: 950, y: 700 }, menu, viewport)).toEqual({ left: 750, top: 460 });
  });
  test('never goes past the 8px margin, even in a tiny window', () => {
    expect(menuPosition({ x: 5, y: 5 }, menu, { width: 150, height: 150 })).toEqual({ left: 8, top: 8 });
  });
});
