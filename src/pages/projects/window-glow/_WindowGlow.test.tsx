import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WindowGlow } from './_WindowGlow';

describe('shadcn 流光边框', () => {
  it('切换配色后仅保留一层，不叠加其他配色', () => {
    const { container, rerender } = render(<WindowGlow />);
    for (const palette of ['spectrum', 'aurora', 'sunset'] as const) {
      rerender(<WindowGlow palette={palette} />);
      const layers = container.querySelectorAll<HTMLElement>('[aria-hidden="true"]');
      expect(Array.from(layers).filter(layer => layer.style.opacity !== '0')).toHaveLength(1);
    }
  });

  it('关闭或同时将线宽和光晕设为零时隐藏全部色层', () => {
    const { container, rerender } = render(<WindowGlow enabled={false} />);
    const visible = () => Array.from(container.querySelectorAll<HTMLElement>('[aria-hidden="true"]'))
      .filter(layer => layer.style.opacity !== '0');
    expect(visible()).toHaveLength(0);
    rerender(<WindowGlow width={0} glow={0} />);
    expect(visible()).toHaveLength(0);
    rerender(<WindowGlow width={0} glow={70} />);
    expect(visible()).toHaveLength(1);
  });
});
