import { describe, expect, it } from 'vitest';
import { formatResumeDate, formatResumeRange, getResume, groupHighlights, resumePageUrl, summaryLines } from './resume';

describe('groupHighlights', () => {
  it('groups consecutive period lines and keeps plain lines together', () => {
    expect(groupHighlights([
      '大力教育时期：甲',
      '大力教育时期：乙',
      '基础架构时期：丙',
      '普通一条',
      '普通两条',
    ])).toEqual([
      { items: ['甲', '乙'], label: '大力教育时期' },
      { items: ['丙'], label: '基础架构时期' },
      { items: ['普通一条', '普通两条'] },
    ]);
  });
});

describe('resumePageUrl', () => {
  it('points at the résumé page on the site origin', () => {
    expect(resumePageUrl('https://zhouhua.site')).toBe('https://zhouhua.site/resume');
  });
});

describe('formatResumeRange', () => {
  it('prints year-month with dots and keeps a year-only range', () => {
    expect(formatResumeRange('2019-03', '2025-04')).toBe('2019.03 - 2025.04');
    expect(formatResumeRange('2008', '2012')).toBe('2008 - 2012');
    expect(formatResumeRange('2025-04')).toBe('2025.04 - 至今');
  });
});

describe('formatResumeDate', () => {
  it('preserves year, year-month, and full-date precision', () => {
    expect(formatResumeDate('1990')).toBe('1990');
    expect(formatResumeDate('1990-03')).toBe('1990.03');
    expect(formatResumeDate('1990-03-15')).toBe('1990.03.15');
  });
});

describe('summaryLines', () => {
  it('keeps a string array and still splits a legacy newline string', () => {
    expect(summaryLines(['第一段', ' 第二段 '])).toEqual(['第一段', '第二段']);
    expect(summaryLines('第一段\n第二段')).toEqual(['第一段', '第二段']);
  });
});

describe('getResume', () => {
  it('exposes the avatar URL from JSON Resume basics', () => {
    expect(getResume().image).toBe('/resume-avatar.webp');
  });

  it('exposes the optional birth date from JSON Resume basics', () => {
    expect(getResume().birthDate).toBe('1990-03');
  });

  it('reads the imported résumé in reverse chronological order', () => {
    const resume = getResume();

    expect(resume.name).toBe('周骅');
    expect(resume.summary.length).toBeGreaterThan(0);
    expect(resume.summary.every(line => line.length > 0 && line.trim() === line)).toBe(true);
    expect(resume.work.map(job => job.name)).toEqual([
      '创业/袋鼠 AI 选房',
      '字节跳动',
      'OYO',
      '平安壹钱包',
      '米喜网络',
      '百度',
      '携程',
      '鼎捷软件',
    ]);
    const bytedance = resume.work.find(job => job.name === '字节跳动');
    expect(bytedance?.highlights.map(group => group.label)).toEqual([
      '大力教育时期',
      '基础架构时期',
    ]);
    expect(bytedance?.highlights[0]?.items).toHaveLength(3);
    expect(resume.work.at(-1)?.highlights).toEqual([]);
  });
});
