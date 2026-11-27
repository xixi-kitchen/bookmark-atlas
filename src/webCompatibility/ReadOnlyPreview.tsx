import { useCallback, useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { ExternalLink, FileText, MousePointer2, RefreshCw, Undo2 } from 'lucide-react';
import { getUiLanguage } from '../i18n';
import { getPreviewOrigin, loadReadOnlyPreview, PreviewError, safePreviewLink, type PreviewErrorCode, type PreviewResult, type PreviewSource } from './previewContent';
import './ReadOnlyPreview.css';

type Props = {
  source: PreviewSource;
  originalUrl: string;
  active: boolean;
  onExitInteraction?: () => void;
  onRestore?: () => void;
};
type PreviewState = { kind: 'loading' } | { kind: 'permission'; denied?: boolean }
  | { kind: 'ready'; data: PreviewResult } | { kind: 'error'; code: PreviewErrorCode };

const en = {
  label: 'Read-only preview',
  load: 'Load preview',
  permission: 'Allow access to the public preview at $1.',
  denied: 'Preview permission is unavailable.',
  loading: 'Loading preview…',
  refresh: 'Refresh preview',
  open: 'Open original page',
  exit: 'Exit preview interaction',
  restore: 'Restore bookmark card',
  hint: 'Click the center to read this preview',
  loaded: 'Loaded $1',
  stale: 'Showing the cached copy from $1',
  empty: 'This page has no text preview.',
  error: {
    network: 'Could not reach the preview source.',
    timeout: 'The preview request timed out.',
    rate_limit: 'The source has reached its request limit. Try again later.',
    not_found: 'The source is unavailable as a public preview.',
    invalid_response: 'The source did not return a supported preview.',
    too_large: 'The source exceeds the preview size limit.',
  },
};
const zh = {
  label: '只读预览',
  load: '加载预览',
  permission: '请允许访问 $1 的公开预览。',
  denied: '无法取得预览权限。',
  loading: '正在加载预览…',
  refresh: '刷新预览',
  open: '打开原页',
  exit: '退出预览交互',
  restore: '恢复书签卡',
  hint: '点按中央阅读预览',
  loaded: '获取于 $1',
  stale: '正在显示 $1 的本机缓存',
  empty: '此页面没有可供预览的文本。',
  error: {
    network: '无法连接预览来源。',
    timeout: '预览请求超时。',
    rate_limit: '来源已达请求限额，请稍后再试。',
    not_found: '该内容暂无法公开预览。',
    invalid_response: '来源返回了无法预览的格式。',
    too_large: '来源内容超过预览大小上限。',
  },
};

export function ReadOnlyPreview(props: Props) {
  return <PreviewSurface key={`${props.source.kind}:${props.source.url}`} {...props} />;
}

function PreviewSurface({ source, originalUrl, active, onExitInteraction, onRestore }: Props) {
  const language = getUiLanguage();
  const text = language === 'zh-CN' ? zh : en;
  const [state, setState] = useState<PreviewState>({ kind: 'loading' });
  const revision = useRef(0);
  const origin = getPreviewOrigin(source);
  const safeOriginal = safePreviewLink(originalUrl);
  const { kind, url } = source;
  const load = useCallback(async (force = false) => {
    const current = ++revision.current;
    setState({ kind: 'loading' });
    try {
      const data = await loadReadOnlyPreview({ kind, url }, { force });
      if (revision.current === current) setState({ kind: 'ready', data });
    } catch (error) {
      if (revision.current === current) setState({ kind: 'error', code: error instanceof PreviewError ? error.code : 'network' });
    }
  }, [kind, url]);

  useEffect(() => {
    const current = ++revision.current;
    async function prepare() {
      if (!origin) {
        setState({ kind: 'error', code: 'invalid_response' });
        return;
      }

      const permissions = globalThis.chrome?.permissions;
      let allowed = !permissions?.contains && !globalThis.chrome?.runtime?.id;
      if (permissions?.contains) {
        try { allowed = await permissions.contains({ origins: [`${origin}/*`] }); } catch { /* The explicit request remains available. */ }
      }
      if (revision.current !== current) return;
      if (allowed) void load();
      else setState({ kind: 'permission' });
    }
    void prepare();
    return () => { ++revision.current; };
  }, [load, origin]);

  const requestAccess = async () => {
    const permissions = globalThis.chrome?.permissions;
    const current = ++revision.current;
    let allowed = false;
    if (origin && permissions?.request) {
      try { allowed = await permissions.request({ origins: [`${origin}/*`] }); } catch { /* Display a permission-specific failure. */ }
    }
    if (revision.current !== current) return;
    if (allowed) void load();
    else setState({ kind: 'permission', denied: true });
  };
  const originalLink = () => safeOriginal && (
    <a href={safeOriginal} aria-label={text.open} title={text.open} target="_blank" rel="noopener noreferrer" tabIndex={active ? undefined : -1}>
      <ExternalLink size={15} aria-hidden />
    </a>
  );
  const showContent = state.kind === 'ready' ? state.data : undefined;
  const timestamp = showContent && new Intl.DateTimeFormat(language, { dateStyle: 'short', timeStyle: 'short' }).format(showContent.savedAt);
  const status = showContent?.content.status;
  const translatedStatus = language === 'zh-CN'
    ? { open: '进行中', closed: '已关闭', merged: '已合并' }
    : { open: 'Open', closed: 'Closed', merged: 'Merged' };
  const statusLabel = status === 'open' || status === 'closed' || status === 'merged' ? translatedStatus[status] : status;
  const stopPointer = (event: PointerEvent | WheelEvent) => { if (active) event.stopPropagation(); };
  return (
    <div className={`atlas-readonly-preview ${active ? 'is-active' : ''}`} onPointerDown={stopPointer} onWheel={stopPointer}>
      <header className="atlas-readonly-preview__toolbar" aria-label={text.label}>
        <FileText size={15} aria-hidden />
        <span>{text.label}</span>
        {active && <>
          {(state.kind === 'loading' || state.kind === 'ready') && <button type="button" aria-label={text.refresh} title={text.refresh} disabled={state.kind === 'loading'} onClick={() => void load(true)}><RefreshCw size={15} aria-hidden /></button>}
          {originalLink()}
          {onRestore && <button type="button" aria-label={text.restore} title={text.restore} onClick={onRestore}><Undo2 size={15} aria-hidden /></button>}
          {onExitInteraction && <button type="button" aria-label={text.exit} title={text.exit} onClick={onExitInteraction}><MousePointer2 size={15} aria-hidden /></button>}
        </>}
      </header>
      <div className="atlas-readonly-preview__body">
        {state.kind === 'loading' && <p role="status">{text.loading}</p>}
        {state.kind === 'permission' && <div className="atlas-readonly-preview__message">
          <p role={state.denied ? 'alert' : undefined}>{state.denied ? text.denied : text.permission.replace('$1', origin ? new URL(origin).hostname : '')}</p>
          {active && <button type="button" onClick={() => void requestAccess()}>{text.load}</button>}
        </div>}
        {state.kind === 'error' && <div className="atlas-readonly-preview__message">
          <p role="alert">{text.error[state.code]}</p>
          {active && <button type="button" onClick={() => void load(true)}>{text.refresh}</button>}
        </div>}
        {showContent && <article>
          {showContent.content.title && <h2>{showContent.content.title}</h2>}
          {statusLabel && <p className="atlas-readonly-preview__metadata">{statusLabel}</p>}
          {showContent.content.summary && <p>{showContent.content.summary}</p>}
          {timestamp && <p className="atlas-readonly-preview__metadata" role={showContent.stale ? 'status' : undefined}>
            {(showContent.stale ? text.stale : text.loaded).replace('$1', timestamp)}
            {showContent.code && ` · ${text.error[showContent.code]}`}
          </p>}
          {showContent.content.markdown ? <Markdown text={showContent.content.markdown} base={showContent.content.linkBase ?? safeOriginal} active={active} /> : !showContent.content.summary && <p>{text.empty}</p>}
        </article>}
      </div>
      {!active && <div className="atlas-readonly-preview__hint">{text.hint}</div>}
    </div>
  );
}

function inlineMarkdown(line: string, base: string | undefined, active: boolean) {
  const pieces = Array.from(line.matchAll(/(!?)\[([^\]\n]{1,400})\]\(([^()\s]{1,1800})\)|`([^`\n]+)`|\*\*([^*\n]+)\*\*/g));
  const rendered = [];
  let cursor = 0;
  for (const token of pieces) {
    const start = token.index;
    if (start > cursor) rendered.push(line.slice(cursor, start));
    cursor = start + token[0].length;
    if (token[4] !== undefined) rendered.push(<code key={start}>{token[4]}</code>);
    else if (token[5] !== undefined) rendered.push(<strong key={start}>{token[5]}</strong>);
    else {
      const label = token[2];
      const href = token[1] || !token[3] ? undefined : safePreviewLink(token[3], base);
      rendered.push(href ? <a key={start} href={href} target="_blank" rel="noopener noreferrer" tabIndex={active ? undefined : -1}>{label}</a> : label);
    }
  }
  if (cursor < line.length) rendered.push(line.slice(cursor));
  return rendered;
}

type MarkdownBlock = { type: 'code' | 'heading' | 'paragraph'; lines: string[]; level?: number }
  | { type: 'list'; lines: string[]; ordered: boolean };

function parsePreviewMarkdown(markdown: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n').slice(0, 900);
  let fence: string | undefined;
  for (const line of lines) {
    const last = blocks.at(-1);
    if (fence) {
      if (line.trim() === fence) fence = undefined;
      else last?.lines.push(line);
      continue;
    }
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})[^\n]*$/)?.[1];
    if (fenceMatch) {
      fence = fenceMatch;
      blocks.push({ type: 'code', lines: [] });
      continue;
    }
    const title = line.match(/^\s*(#{1,6})\s+(.+)$/);
    if (title) {
      blocks.push({ type: 'heading', level: title[1]?.length, lines: [title[2] ?? ''] });
      continue;
    }
    const item = line.match(/^\s*([-+*]|\d+\.)\s+(.+)$/);
    if (item) {
      const ordered = Boolean(item[1]?.endsWith('.'));
      if (last?.type === 'list' && last.ordered === ordered) last.lines.push(item[2] ?? '');
      else blocks.push({ type: 'list', ordered, lines: [item[2] ?? ''] });
      continue;
    }
    if (line.trim()) blocks.push({ type: 'paragraph', lines: [line] });
  }
  return blocks;
}

function Markdown({ text, base, active }: { text: string; base?: string; active: boolean }) {
  return parsePreviewMarkdown(text).map((block, index) => {
    if (block.type === 'code') return <pre key={index}><code>{block.lines.join('\n')}</code></pre>;
    if (block.type === 'list') {
      const Tag = block.ordered ? 'ol' : 'ul';
      return <Tag key={index}>{block.lines.map((line, i) => <li key={i}>{inlineMarkdown(line, base, active)}</li>)}</Tag>;
    }
    const content = inlineMarkdown(block.lines[0] ?? '', base, active);
    if (block.type === 'heading') {
      const Title = block.level === 1 ? 'h2' : block.level === 2 ? 'h3' : 'h4';
      return <Title key={index}>{content}</Title>;
    }
    return <p key={index}>{content}</p>;
  });
}
