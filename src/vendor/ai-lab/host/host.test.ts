import { describe, expect, it } from 'vitest';
import { CAPABILITY_SLUGS, capabilityHref, DEFAULT_CAPABILITY } from '../core/_catalog';
import { capabilityFromPath, normalizeLabHref } from '../core/_logic';
import { basePath, projectsHref, repository } from './config';

describe('blog lab mount', () => {
  it('preserves the blog links', () => {
    expect(basePath).toBe('/projects/ai-lab');
    expect(projectsHref).toBe('/projects');
    expect(repository).toBe('https://github.com/zhouhua/browser-ai-lab');
    expect(capabilityHref(DEFAULT_CAPABILITY)).toBe(basePath);
    expect(capabilityFromPath('/vector')).toBeNull();
  });
  it.each(CAPABILITY_SLUGS)('round trips %s and chat identifiers', (slug) => {
    const href = capabilityHref(slug);
    expect(capabilityFromPath(href)).toBe(slug);
    expect(capabilityFromPath(`${href}/`)).toBe(slug);
    expect(capabilityHref(slug, 'a/b')).toBe(normalizeLabHref(`${href}/`, '?chat=a%2Fb'));
  });
});
