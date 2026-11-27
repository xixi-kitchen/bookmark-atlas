import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyPreview } from './ReadOnlyPreview';
import { getPreviewOrigin, loadReadOnlyPreview, type PreviewSource } from './previewContent';

const github: PreviewSource = { kind: 'github', url: 'https://api.github.com/repos/my-org/example/issues/3' };
const markdown: PreviewSource = { kind: 'markdown', url: 'https://code.claude.com/docs/zh-CN/commands.md' };
const originalUrl = 'https://github.com/my-org/example/issues/3';
const issue = { title: 'Example issue', state: 'open', body: '[Examples](https://example.com/examples)\n\n# Steps\n\n- Open the editor', html_url: originalUrl };
const makeJson = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
const makeMarkdown = (value: string) => new Response(value, { headers: { 'content-type': 'text/markdown; charset=utf-8' } });

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('read-only site preview', () => {
  it('waits for an explicit per-origin permission request and keeps the original link separate', async () => {
    const contains = vi.fn(async () => false);
    const request = vi.fn(async () => true);
    vi.stubGlobal('chrome', { permissions: { contains, request } });
    const fetcher = vi.fn().mockImplementation(async () => makeJson(issue));
    vi.stubGlobal('fetch', fetcher);
    const restore = vi.fn();
    const exit = vi.fn();

    render(<ReadOnlyPreview source={github} originalUrl={originalUrl} active onRestore={restore} onExitInteraction={exit} />);
    const load = await screen.findByRole('button', { name: 'Load preview' });
    expect(fetcher).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(load);
    expect(request).toHaveBeenCalledWith({ origins: ['https://api.github.com/*'] });

    expect(await screen.findByText('Example issue')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Examples' })).toHaveAttribute('href', 'https://example.com/examples');
    expect(screen.getByRole('link', { name: 'Open original page' })).toHaveAttribute('href', originalUrl);
    expect(fetcher).toHaveBeenCalledWith(github.url, expect.objectContaining({ credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Restore bookmark card' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exit preview interaction' }));
    expect(restore).toHaveBeenCalledOnce();
    expect(exit).toHaveBeenCalledOnce();
  });

  it('never renders Markdown as executable HTML or uses script and credential-bearing links', async () => {
    vi.stubGlobal('chrome', { permissions: { contains: async () => true } });
    const body = '# Commands\n\n<script>alert("test")</script>\n\n[Bad](javascript:alert%281%29) [Private](https://user:pass@example.com/path) [Good](./setup.md)\n\n```sh\nnpm test\n```';
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => makeMarkdown(body)));

    const { container } = render(<ReadOnlyPreview source={markdown} originalUrl="https://code.claude.com/docs/zh-CN/commands" active />);
    expect(await screen.findByRole('heading', { name: 'Commands' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Good' })).toHaveAttribute('href', 'https://code.claude.com/docs/zh-CN/setup.md');
    expect(screen.queryByRole('link', { name: 'Bad' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Private' })).not.toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('pre code')).toHaveTextContent('npm test');
  });

  it('coalesces preview loads and shows an expired local copy when refresh is rate limited', async () => {
    const unique: PreviewSource = { ...github, url: github.url.replace(/3$/, '12') };
    const fetcher = vi.fn()
      .mockImplementationOnce(async () => makeJson(issue))
      .mockImplementationOnce(async () => new Response('', { status: 429 }));
    vi.stubGlobal('fetch', fetcher);
    const [a, b] = await Promise.all([loadReadOnlyPreview(unique), loadReadOnlyPreview(unique)]);
    expect(a).toEqual(b);
    expect(fetcher).toHaveBeenCalledOnce();

    expect(await loadReadOnlyPreview(unique, { force: true })).toMatchObject({
      stale: true, code: 'rate_limit', content: { title: 'Example issue' },
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('does not follow redirects or read oversized bodies', async () => {
    const unique: PreviewSource = { ...github, url: github.url.replace(/3$/, '13') };
    const fetcher = vi.fn()
      .mockImplementationOnce(async () => new Response('body', { status: 302, headers: { location: 'https://other.example/private' } }))
      .mockImplementationOnce(async () => new Response('{}', { headers: { 'content-type': 'application/json', 'content-length': '1048576' } }));
    vi.stubGlobal('fetch', fetcher);
    await expect(loadReadOnlyPreview(unique)).rejects.toMatchObject({ code: 'invalid_response' });
    await expect(loadReadOnlyPreview(unique)).rejects.toMatchObject({ code: 'too_large' });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('retains repository details while loading a UTF-8 README with document-relative links', async () => {
    const repo: PreviewSource = { kind: 'github', url: 'https://api.github.com/repos/my-org/preview-readme' };
    const readme = 'https://github.com/my-org/preview-readme/blob/main/README.md';
    const encoded = btoa(String.fromCharCode(...new TextEncoder().encode('# 使用指南\n\n[Details](./docs/notes.md)')));
    const fetcher = vi.fn()
      .mockResolvedValueOnce(makeJson({ full_name: 'my-org/preview-readme', description: 'Project summary', private: false }))
      .mockResolvedValueOnce(makeJson({ name: 'README.md', content: encoded, encoding: 'base64', html_url: readme }));
    vi.stubGlobal('chrome', { permissions: { contains: async () => true } });
    vi.stubGlobal('fetch', fetcher);

    render(<ReadOnlyPreview source={repo} originalUrl="https://github.com/my-org/preview-readme" active />);
    expect(await screen.findByRole('heading', { name: '使用指南' })).toBeInTheDocument();
    expect(screen.getByText('Project summary')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Details' })).toHaveAttribute('href', 'https://github.com/my-org/preview-readme/blob/main/docs/notes.md');
    expect(fetcher).toHaveBeenLastCalledWith(repo.url + '/readme', expect.anything());
  });

  it('reports declined optional access without fetching content or removing the original link', async () => {
    vi.stubGlobal('chrome', { permissions: { contains: async () => false, request: async () => false } });
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    render(<ReadOnlyPreview source={github} originalUrl={originalUrl} active />);
    fireEvent.click(await screen.findByRole('button', { name: 'Load preview' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Preview permission is unavailable.');
    expect(screen.getByRole('link', { name: 'Open original page' })).toHaveAttribute('href', originalUrl);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('rejects a noncatalogue Markdown path before any permission check or network request', async () => {
    const unapproved: PreviewSource = { ...markdown, url: 'https://code.claude.com/docs/zh-CN/unverified.md' };
    const contains = vi.fn();
    const request = vi.fn();
    const fetcher = vi.fn();
    vi.stubGlobal('chrome', { permissions: { contains, request } });
    vi.stubGlobal('fetch', fetcher);
    expect(getPreviewOrigin(unapproved)).toBeUndefined();
    await expect(loadReadOnlyPreview(unapproved)).rejects.toMatchObject({ code: 'invalid_response' });
    render(<ReadOnlyPreview source={unapproved} originalUrl={originalUrl} active />);
    expect(await screen.findByRole('alert')).toHaveTextContent('The source did not return a supported preview.');
    expect(contains).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('ignores previous requests when the preview source changes', async () => {
    vi.stubGlobal('chrome', { permissions: { contains: async () => true } });
    let resolveOld!: (response: Response) => void;
    const old = new Promise<Response>(resolve => { resolveOld = resolve; });
    const oldSource: PreviewSource = { ...github, url: github.url.replace(/3$/, '58') };
    const newSource: PreviewSource = { ...github, url: github.url.replace(/3$/, '59') };
    const fetcher = vi.fn().mockReturnValueOnce(old).mockResolvedValueOnce(makeJson({ ...issue, title: 'Current result' }));
    vi.stubGlobal('fetch', fetcher);
    const { rerender } = render(<ReadOnlyPreview source={oldSource} originalUrl={originalUrl} active />);
    await waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
    rerender(<ReadOnlyPreview source={newSource} originalUrl={originalUrl} active />);
    expect(await screen.findByText('Current result')).toBeInTheDocument();
    await act(async () => { resolveOld(makeJson({ ...issue, title: 'Previous result' })); });
    expect(screen.queryByText('Previous result')).not.toBeInTheDocument();
  });
});
