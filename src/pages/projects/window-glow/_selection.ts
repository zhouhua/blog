// 和照片共用 420 × 280 的坐标系，预览缩放时选区仍对应同一块内容。
export const canvas = { height: 280, width: 420 };
export const initialRect = { bottom: 210, left: 84, right: 336, top: 70 };
export type SelectionRect = typeof initialRect;
export const handles = { ne: '右上', nw: '左上', se: '右下', sw: '左下' };
export type Action = 'move' | keyof typeof handles;

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(n, max));
}

export function adjustRect(rect: SelectionRect, action: Action, dx: number, dy: number): SelectionRect {
  const { bottom, left, right, top } = rect;
  if (action === 'move') {
    const x = clamp(dx, -left, canvas.width - right);
    const y = clamp(dy, -top, canvas.height - bottom);
    return { bottom: bottom + y, left: left + x, right: right + x, top: top + y };
  }
  const min = 64;
  return {
    bottom: action.includes('s') ? clamp(bottom + dy, top + min, canvas.height) : bottom,
    left: action.includes('w') ? clamp(left + dx, 0, right - min) : left,
    right: action.includes('e') ? clamp(right + dx, left + min, canvas.width) : right,
    top: action.includes('n') ? clamp(top + dy, 0, bottom - min) : top,
  };
}
