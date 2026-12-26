import { describe, expect, it } from 'vitest';
import { adjustRect, initialRect } from './_selection';

describe('截图选区', () => {
  it.each([
    ['nw', { left: 94, top: 90 }],
    ['ne', { right: 346, top: 90 }],
    ['sw', { bottom: 230, left: 94 }],
    ['se', { bottom: 230, right: 346 }],
  ] as const)('拖动 %s 手柄时固定对角', (action, edges) => {
    expect(adjustRect(initialRect, action, 10, 20)).toEqual({ ...initialRect, ...edges });
  });

  it('限制最小尺寸，不能越过对角', () => {
    expect(adjustRect(initialRect, 'nw', 500, 500)).toEqual({ ...initialRect, left: 272, top: 146 });
    expect(adjustRect(initialRect, 'se', -500, -500)).toEqual({ ...initialRect, bottom: 134, right: 148 });
  });

  it('缩放可以铺满画布，移动时不超出边界', () => {
    const rect = adjustRect(initialRect, 'nw', -400, -300);
    const full = adjustRect(rect, 'se', 600, 500);
    expect(full).toEqual({ bottom: 280, left: 0, right: 420, top: 0 });
    expect(adjustRect(full, 'move', 60, -80)).toEqual(full);
    expect(adjustRect(initialRect, 'move', -1000, 1000)).toEqual({ bottom: 280, left: 0, right: 252, top: 140 });
  });
});
