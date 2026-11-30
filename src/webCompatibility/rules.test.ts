import { describe, expect, it, vi } from 'vitest';
import { getCompatibility, getCompatibilityUrl } from './rules';

describe('site compatibility rules', () => {
  it('lets unknown HTTPS pages load immediately without treating them as verified', () => {
    expect(getCompatibility('https://example.net/articles/1')).toMatchObject({ mode: 'embed', status: 'unverified' });
    expect(getCompatibility('https://api-docs.deepseek.com.evil.test/').id).toBeUndefined();
    expect(getCompatibility('http://api-docs.deepseek.com/').id).toBeUndefined();
    expect(getCompatibility('https://api-docs.deepseek.com:1443/').id).toBeUndefined();
    expect(getCompatibility('https://name:private@api-docs.deepseek.com/').preview).toBeUndefined();
  });

  it('matches site sections and tenant domains independently', () => {
    expect(getCompatibility('https://pudding.cool/2026/11/pi/')).toMatchObject({ id: 'the-pudding', mode: 'embed', status: 'verified' });
    expect(getCompatibility('https://tenant.feishu.cn/docx/RfOrdX0htoBJ3ExRckCcV9vXnKc')).toMatchObject({ mode: 'embed', status: 'verified' });
    expect(getCompatibility('https://tenant.feishu.cn/wiki/MyPage')).toMatchObject({ mode: 'link', status: 'unverified' });
    expect(getCompatibility('https://feishu.cn.other.test/docx/RfOrdX0htoBJ3ExRckCcV9vXnKc').id).toBeUndefined();
    expect(getCompatibility('https://boingboing.net/')).toMatchObject({ id: 'boing-boing-home', mode: 'embed' });
    expect(getCompatibility('https://boingboing.net/2026/11/22/article.html')).toMatchObject({ mode: 'link' });
    expect(getCompatibility('https://developers.openai.com/api/docs')).toMatchObject({ mode: 'embed' });
    expect(getCompatibility('https://platform.openai.com/api-keys')).toMatchObject({ mode: 'link', status: 'blocked' });
    expect(getCompatibility('https://docs.x.ai/overview')).toMatchObject({ mode: 'preview' });
  });

  it.each([
    ['https://github.com/example/project', 'https://api.github.com/repos/example/project'],
    ['https://github.com/example/project/issues/123?private=value#note', 'https://api.github.com/repos/example/project/issues/123'],
    ['https://github.com/example/project/pull/123', 'https://api.github.com/repos/example/project/pulls/123'],
    ['https://github.com/example/project/releases/tag/release%2Fnext', 'https://api.github.com/repos/example/project/releases/tags/release%2Fnext'],
    ['https://github.com/example/project/releases/latest', 'https://api.github.com/repos/example/project/releases/latest'],
    ['https://gist.github.com/octocat/6cad326836d38bd3a7ae', 'https://api.github.com/gists/6cad326836d38bd3a7ae'],
  ])('builds a fixed public API request for %s', (url, endpoint) => {
    expect(getCompatibility(url)).toMatchObject({ mode: 'preview', preview: { kind: 'github', url: endpoint } });
  });

  it('only resolves known Markdown paths and never forwards link tokens', () => {
    expect(getCompatibility('https://code.claude.com/docs/zh-CN/commands?token=private#menu')).toMatchObject({
      mode: 'preview', preview: { kind: 'markdown', url: 'https://code.claude.com/docs/zh-CN/commands.md' },
    });
    expect(getCompatibility('https://code.claude.com/docs/zh-CN/commands-unverified')).toMatchObject({ mode: 'link' });
    expect(getCompatibility('https://github.com/login')).toMatchObject({ mode: 'link' });
    expect(getCompatibility('https://github.com/example/project/pull/12/files').preview).toBeUndefined();
    expect(getCompatibility('https://github.com/example/project/releases/tag/%2E%2E%2Fprivate').preview).toBeUndefined();
  });

  it('only sends a public catalogue anchor to the localized website', () => {
    expect(getCompatibilityUrl('zh-CN', 'the-pudding')).toBe('https://xixi-kitchen.github.io/bookmark-atlas/zh/compatibility.html#the-pudding');
    expect(getCompatibilityUrl('en', 'example.com?private=token#anchor')).toBe('https://xixi-kitchen.github.io/bookmark-atlas/compatibility.html');
  });

  it('opens the bundled compatibility page for the isolated test extension', () => {
    vi.stubGlobal('chrome', { runtime: {
      getManifest: () => ({ version_name: '0.9.9-test.20261127.1' }),
      getURL: (path: string) => `chrome-extension://test-provider/${path}`,
    } });
    try {
      expect(getCompatibilityUrl('zh-CN', 'github')).toBe('chrome-extension://test-provider/site-compatibility/zh-CN/index.html#github');
      expect(getCompatibilityUrl('en', 'https://private.example/?secret=true')).toBe('chrome-extension://test-provider/site-compatibility/en/index.html');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
