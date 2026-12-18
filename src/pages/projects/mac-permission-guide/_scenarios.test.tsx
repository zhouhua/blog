import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Demo from './_index';
import { scenarios } from './_scenarios';

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    disconnect() {}
    observe() {}
  });
  document.body.innerHTML = '<div id="selected-usage"></div>';
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
  document.body.innerHTML = '';
});

function select(id: string) {
  fireEvent.change(screen.getByRole('combobox'), { target: { value: id } });
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

it('lists all 39 distinct entries and keeps source-only APIs out of the published example', () => {
  render(<Demo wallpaper="" />);
  expect(new Set(scenarios.map(s => s.id)).size).toBe(39);
  expect(screen.getAllByRole('option')).toHaveLength(39);
  select('Camera');
  const usage = document.querySelector('#selected-usage')!;
  expect(usage.textContent).toContain('NSCameraUsageDescription');
  expect(usage.textContent).toContain('Permission::Camera.request()');
  expect(usage.textContent).toContain('--features camera');
  expect(usage.textContent).not.toContain('@0.1.0');
  select('Accessibility');
  expect(usage.textContent).toContain('mac-permission-guide@0.1.0 --features accessibility');
  expect(usage.textContent).toContain('Permission::Accessibility.open_settings()');
});

it('keeps the full-disk panel open until dismissed and leaves verification to the app', () => {
  render(<Demo wallpaper="" />);
  select('FullDiskAccess');
  click('拖动或点击添加星图');
  fireEvent.click(screen.getByRole('switch', { name: '允许星图使用完全磁盘访问' }));
  click('关闭引导');
  click('返回应用');
  click('备份资料');
  expect(screen.getByRole('status').textContent).toContain('仅代表本次操作');
});

it('allows denial, subsequent management and a limited photo grant', () => {
  render(<Demo wallpaper="" />);
  select('Microphone');
  click('录制旁白');
  click('不允许');
  expect(screen.getByRole('status').textContent).toContain('拒绝');
  click('打开设置');
  fireEvent.click(screen.getByRole('switch'));
  expect(screen.getByRole('status').textContent).toContain('已获准');
  select('Photos');
  click('导入照片');
  fireEvent.click(within(screen.getByRole('dialog')).getByText('仅允许所选照片'));
  expect(screen.getByRole('status').textContent).toContain('部分');
});

it('distinguishes opening a pane from requesting file access', () => {
  render(<Demo wallpaper="" />);
  select('Documents');
  click('打开文稿');
  click('不允许');
  click('打开设置');
  expect(screen.queryByRole('dialog')).toBeNull();
  click('返回星图验证');
  click('打开文稿');
  expect(screen.getByRole('status').textContent).toContain('失败');
  click('打开设置');
  fireEvent.click(screen.getByRole('switch'));
  click('返回星图验证');
  click('打开文稿');
  expect(screen.getByRole('status').textContent).toContain('模拟成功');
  click('重新演示');
  expect(screen.getByRole('status').textContent).toContain('首次访问');
});
