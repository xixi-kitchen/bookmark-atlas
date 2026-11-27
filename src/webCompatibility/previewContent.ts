import catalog from './catalog.json';

export type PreviewSource = { kind: 'github' | 'markdown'; url: string };
export type PreviewErrorCode = 'network' | 'timeout' | 'rate_limit' | 'not_found' | 'invalid_response' | 'too_large';
export type PreviewContent = {
  title?: string;
  summary?: string;
  status?: string;
  markdown: string;
  linkBase?: string;
};
export type PreviewResult = {
  content: PreviewContent;
  savedAt: number;
  stale: boolean;
  code?: PreviewErrorCode;
};

const CACHE_KEY = 'bookmarkAtlas.webPreview.session.v1';
const CACHE_LIFETIME = 10 * 60 * 1000;
const MAX_STALE_AGE = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 12;
const MAX_RESPONSE_BYTES = 256 * 1024;
const MAX_MARKDOWN_CHARS = 96 * 1024;
const MAX_REQUEST_MS = 10_000;
const markdownEndpoints = new Set(catalog.rules.flatMap(({ preview }) => preview?.kind === 'markdown' && preview.url ? [preview.url] : []));

type CacheEntry = { key: string; content: PreviewContent; savedAt: number };
const memoryCache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<PreviewResult>>();

export class PreviewError extends Error {
  constructor(readonly code: PreviewErrorCode) { super(code); }
}

export function safePreviewLink(raw: string, base?: string): string | undefined {
  if (/^[\s]*$|[\u0000-\u001f\u007f]/.test(raw)) return undefined;
  try {
    const url = new URL(raw, base);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

function endpointFor(source: PreviewSource): URL {
  const resolved = safePreviewLink(source.url);
  if (!resolved) throw new PreviewError('invalid_response');
  const url = new URL(resolved);
  if (url.protocol !== 'https:' || url.port || url.hash) throw new PreviewError('invalid_response');
  if (source.kind === 'github') {
    const githubResource = /^\/(?:gists\/[a-f0-9]+|repos\/[a-z\d._-]+\/[a-z\d._-]+(?:\/readme|\/(?:issues|pulls)\/\d+|\/releases\/(?:latest|\d+|tags\/[^/]+))?)$/i;
    if (url.hostname !== 'api.github.com' || !githubResource.test(url.pathname)) throw new PreviewError('invalid_response');
    const query = Array.from(url.searchParams.keys());
    if (query.length && (!url.pathname.endsWith('/readme') || query.length !== 1 || query[0] !== 'ref')) {
      throw new PreviewError('invalid_response');
    }
  } else if (!markdownEndpoints.has(url.href)) {
    throw new PreviewError('invalid_response');
  }
  return url;
}

export function getPreviewOrigin(source: PreviewSource): string | undefined {
  try { return endpointFor(source).origin; } catch { return undefined; }
}

function getCache(): CacheEntry[] {
  try {
    const values: unknown = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? '[]');
    if (!Array.isArray(values)) return [];
    return values.filter((entry): entry is CacheEntry => Boolean(
      entry && typeof entry.key === 'string' && Number.isFinite(entry.savedAt)
      && entry.content && typeof entry.content.markdown === 'string',
    )).slice(0, MAX_CACHE_ENTRIES);
  } catch {
    return [];
  }
}

function remember(entry: CacheEntry) {
  memoryCache.delete(entry.key);
  memoryCache.set(entry.key, entry);
  if (memoryCache.size > MAX_CACHE_ENTRIES) {
    const oldest = memoryCache.keys().next().value;
    if (oldest) memoryCache.delete(oldest);
  }
  try {
    const other = getCache().filter(item => item.key !== entry.key && Date.now() - item.savedAt < MAX_STALE_AGE);
    sessionStorage.setItem(CACHE_KEY, JSON.stringify([entry, ...other].slice(0, MAX_CACHE_ENTRIES)));
  } catch {
    // A profile may restrict sessionStorage or reach its local quota.
  }
}

export async function loadReadOnlyPreview(source: PreviewSource, options: { force?: boolean } = {}): Promise<PreviewResult> {
  const endpoint = endpointFor(source);
  const key = `${source.kind}:${endpoint.href}`;
  const stored = memoryCache.get(key) ?? getCache().find(entry => entry.key === key);
  const age = stored ? Date.now() - stored.savedAt : Infinity;
  const cached = stored && age >= 0 && age < MAX_STALE_AGE ? stored : undefined;
  if (!options.force && cached && age < CACHE_LIFETIME) {
    return { content: cached.content, savedAt: cached.savedAt, stale: false };
  }
  const pending = inFlight.get(key);
  if (pending) return pending;
  const operation = (async () => {
    try {
      const content = source.kind === 'github'
        ? await getGitHubPreview(endpoint)
        : { markdown: limitMarkdown(await fetchPreviewText(endpoint, 'markdown')) };
      const savedAt = Date.now();
      remember({ key, content, savedAt });
      return { content, savedAt, stale: false };
    } catch (error) {
      const code = error instanceof PreviewError ? error.code : 'network';
      if (cached && ['network', 'timeout', 'rate_limit'].includes(code)) {
        return { content: cached.content, savedAt: cached.savedAt, stale: true, code };
      }
      throw error instanceof PreviewError ? error : new PreviewError(code);
    }
  })();
  inFlight.set(key, operation);
  try { return await operation; } finally { inFlight.delete(key); }
}

async function fetchPreviewText(endpoint: URL, format: 'github' | 'markdown'): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), MAX_REQUEST_MS);
  try {
    const response = await fetch(endpoint.href, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      cache: 'no-store',
      headers: { Accept: format === 'github' ? 'application/vnd.github+json' : 'text/markdown, text/plain;q=0.9' },
    });

    if (response.status === 429 || (response.status === 403 && (
      response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after')
    ))) throw new PreviewError('rate_limit');
    if (response.status === 404) throw new PreviewError('not_found');
    if (response.status >= 500) throw new PreviewError('network');
    if (!response.ok || response.redirected || (response.url && response.url !== endpoint.href)) throw new PreviewError('invalid_response');

    const contentType = response.headers.get('content-type')?.split(';')[0]?.trim();
    const accepted = format === 'github'
      ? ['application/json', 'application/vnd.github+json']
      : ['text/markdown', 'text/plain'];
    if (!contentType || !accepted.includes(contentType)) throw new PreviewError('invalid_response');
    if (Number(response.headers.get('content-length')) > MAX_RESPONSE_BYTES) {
      await response.body?.cancel().catch(() => {});
      throw new PreviewError('too_large');
    }

    const text = await readBoundedText(response);
    if (!text.trim() || (format === 'markdown' && /^\s*<(?:!doctype html|html\b|head\b|body\b)/i.test(text))) {
      throw new PreviewError('invalid_response');
    }
    return text;
  } catch (error) {
    if (controller.signal.aborted) throw new PreviewError('timeout');
    throw error instanceof PreviewError ? error : new PreviewError('network');
  } finally {
    window.clearTimeout(timer);
  }
}

async function readBoundedText(response: Response): Promise<string> {
  if (!response.body) throw new PreviewError('invalid_response');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let output = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_RESPONSE_BYTES) {
        await reader.cancel().catch(() => {});
        throw new PreviewError('too_large');
      }
      output += decoder.decode(value, { stream: true });
    }
    return output + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function shortText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, 420) : undefined;
}

function limitMarkdown(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, MAX_MARKDOWN_CHARS) : '';
}

async function getGitHubObject(endpoint: URL): Promise<Record<string, unknown>> {
  const text = await fetchPreviewText(endpoint, 'github');
  try {
    const payload = record(JSON.parse(text));
    if (payload) return payload;
  } catch {
    // The shape of the payload is checked by the calling resource handler.
  }
  throw new PreviewError('invalid_response');
}

function githubLink(value: unknown): string | undefined {
  const href = typeof value === 'string' ? safePreviewLink(value) : undefined;
  return href && new URL(href).hostname === 'github.com' ? href : undefined;
}

function decodeReadme(payload: Record<string, unknown>): string {
  if (typeof payload.content !== 'string' || payload.encoding !== 'base64') throw new PreviewError('invalid_response');
  try {
    const binary = atob(payload.content);
    return limitMarkdown(new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0))));
  } catch {
    throw new PreviewError('invalid_response');
  }
}

async function getGitHubPreview(endpoint: URL): Promise<PreviewContent> {
  const payload = await getGitHubObject(endpoint);
  if (endpoint.pathname.endsWith('/readme')) {
    return { title: shortText(payload.name), markdown: decodeReadme(payload), linkBase: githubLink(payload.html_url) };
  }
  if (endpoint.pathname.startsWith('/gists/')) {
    const files = Object.entries(record(payload.files) ?? {});
    if (!files.length) throw new PreviewError('invalid_response');
    const markdown = files.slice(0, 8).map(([name, value]) => {
      const file = record(value);
      const text = typeof file?.content === 'string' ? file.content.slice(0, 12_000) : '';
      const fence = '````';
      return `### ${name.replace(/[\n\r]/g, ' ').slice(0, 120)}\n\n${fence}\n${text}\n${fence}`;
    }).join('\n\n');
    return { title: shortText(payload.description) ?? 'GitHub Gist', markdown: limitMarkdown(markdown) };
  }
  const title = shortText(payload.title) ?? shortText(payload.name) ?? shortText(payload.tag_name);
  const repoResource = /^\/repos\/[^/]+\/[^/]+$/.test(endpoint.pathname);
  if (repoResource) {
    const repoTitle = shortText(payload.full_name) ?? title;
    if (!repoTitle || payload.private === true) throw new PreviewError('invalid_response');
    const summary = shortText(payload.description);
    const readmeUrl = new URL(endpoint);
    readmeUrl.pathname += '/readme';
    try {
      const readme = await getGitHubObject(readmeUrl);
      return { title: repoTitle, summary, markdown: decodeReadme(readme), linkBase: githubLink(readme.html_url) };
    } catch (error) {
      // The repository summary remains readable without its optional README.
      if (!summary && error instanceof PreviewError && error.code !== 'not_found') throw error;
      return { title: repoTitle, summary, markdown: '', linkBase: githubLink(payload.html_url) };
    }
  }
  if (!title) throw new PreviewError('invalid_response');
  const status = payload.merged === true ? 'merged' : shortText(payload.state) ?? shortText(payload.tag_name);
  return { title, status, markdown: limitMarkdown(payload.body), linkBase: githubLink(payload.html_url) };
}
