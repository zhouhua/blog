import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { examplesFor } from './_examples';
import Demo from './_index';
import { scenarios } from './_scenarios';

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    disconnect() {}
    observe() {}
  });
  const usage = document.createElement('div');
  usage.id = 'selected-usage';
  for (const { id } of scenarios) {
    const example = document.createElement('article');
    example.dataset.example = id;
    usage.append(example);
  }
  document.body.append(usage);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
  document.body.innerHTML = '';
});

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

it('exposes only four drag targets with matching usage examples', () => {
  render(<Demo wallpaper="" />);
  const choices = screen.getByRole('group', { name: '选择拖动权限' });
  expect(within(choices).getAllByRole('button').map(b => b.textContent))
    .toEqual(['屏幕录制', '辅助功能', '输入监控', '完全磁盘访问']);
  for (const scenario of scenarios) {
    click(scenario.label);
    const shown = document.querySelectorAll<HTMLElement>('[data-example]:not([hidden])');
    expect(Array.from(shown, el => el.dataset.example)).toEqual([scenario.id]);
    const { appkit, cargo, react, rust, tauri } = examplesFor(scenario);
    expect(rust).toContain(`Permission::${scenario.id}.open_settings()`);
    expect(tauri).toContain(`Permission::${scenario.id};`);
    expect(appkit).toContain(`MPGOpenSettings(MPG${scenario.id})`);
    expect(react).toContain(`permission="${scenario.id[0]!.toLowerCase() + scenario.id.slice(1)}"`);
    expect(cargo).toBe(`cargo add mac-permission-guide${scenario.feature ? ` --features ${scenario.feature}` : ''}`);
    expect(screen.getByText(`开启${scenario.label}权限`)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  }
});

it('falls back to screen recording for retired links and resets when switching panes', () => {
  window.history.replaceState(null, '', '/?permission=Camera');
  render(<Demo wallpaper="" />);
  expect(screen.getByText('开启屏幕录制权限')).toBeTruthy();
  click('拖动或点击添加星图');
  click('输入监控');
  expect(screen.queryByRole('switch', { name: '允许星图使用输入监控' })).toBeNull();
  expect(window.location.search).toBe('?permission=InputMonitoring');
});

it.each(scenarios.slice(0, 3))('detects the switch for $id after adding the app', ({ id, label }) => {
  render(<Demo wallpaper="" />);
  click(label);
  click('拖动或点击添加星图');
  const name = id === 'ScreenRecording' ? '允许星图录制屏幕' : `允许星图使用${label}`;
  const toggle = screen.getByRole('switch', { name });
  expect(toggle.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(toggle);
  expect(screen.queryByRole('button', { name: '关闭引导' })).toBeNull();
  expect(screen.getByRole('status').textContent).toContain('已检测到');
});

it('keeps the full-disk panel open until dismissed and leaves verification to the app', () => {
  render(<Demo wallpaper="" />);
  click('完全磁盘访问');
  click('拖动或点击添加星图');
  fireEvent.click(screen.getByRole('switch', { name: '允许星图使用完全磁盘访问' }));
  click('关闭引导');
  click('返回应用');
  click('备份资料');
  expect(screen.getByRole('status').textContent).toContain('仅代表本次操作');
});
