import { Ellipsis, ExternalLink, FileText, Globe, Link2, Maximize, Minimize, MousePointer2, PanelTop, Play, RefreshCw, ShieldAlert, X, Youtube } from 'lucide-react';
import { memo, useEffect, useId, useRef, useState, type MouseEvent, type PointerEvent, type WheelEvent } from 'react';
import { isSafeEmbeddableUrl } from './bookmarkElements';
import { getUiLanguage, t } from '../i18n';
import { ReadOnlyPreview } from '../webCompatibility/ReadOnlyPreview';
import { getCompatibilityUrl, type CompatibilityResult } from '../webCompatibility/rules';
import { useWebEmbedLoadState } from './useWebEmbedLoadState';
import './WebEmbedHelp.css';

const WEB_EMBED_FEATURES = [
  'accelerometer',
  'autoplay',
  'camera',
  'clipboard-read',
  'clipboard-write',
  'display-capture',
  'encrypted-media',
  'fullscreen',
  'geolocation',
  'gyroscope',
  'magnetometer',
  'microphone',
  'midi',
  'payment',
  'picture-in-picture',
  'publickey-credentials-get',
  'screen-wake-lock',
  'serial',
  'usb',
  'web-share',
  'xr-spatial-tracking',
] as const;

export const WEB_EMBED_ALLOW = WEB_EMBED_FEATURES.join('; ');
export const BILIBILI_VIDEO_ALLOW = WEB_EMBED_FEATURES.filter((feature) => feature !== 'autoplay').join('; ');

export const WEB_EMBED_SANDBOX = [
  'allow-downloads',
  'allow-forms',
  'allow-modals',
  'allow-orientation-lock',
  'allow-pointer-lock',
  'allow-popups',
  'allow-presentation',
  'allow-same-origin',
  'allow-scripts',
].join(' ');

type Props = {
  elementId: string;
  url: string;
  active: boolean;
  onExitInteraction?: () => void;
  onRestore?: () => void;
  compatibility?: CompatibilityResult;
  // Included in the memo identity: translations read the app's current preference.
  uiLanguage?: ReturnType<typeof getUiLanguage>;
};

export const WebEmbed = memo(function WebEmbed({ elementId, url, active, onExitInteraction, onRestore, compatibility, uiLanguage = getUiLanguage() }: Props) {
  const [refreshRevision, setRefreshRevision] = useState(0);
  const [isFullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  const [view, setView] = useState({ url, bilibiliView: 'player' as 'player' | 'page', helpOpen: false, previewOpen: false });
  // Avoid committing the new full-page URL before an effect resets the player mode.
  // Do not key this component by raw URL: equivalent resolved requests must persist.
  if (view.url !== url) setView({ url, bilibiliView: 'player', helpOpen: false, previewOpen: false });
  else if (!active && (view.helpOpen || view.previewOpen)) setView({ ...view, helpOpen: false, previewOpen: false });
  const bilibiliView = view.url === url ? view.bilibiliView : 'player';
  const helpOpen = view.url === url && view.helpOpen;
  const preview = active && view.url === url && view.previewOpen ? compatibility?.preview : undefined;
  const helpId = useId();
  const embedRef = useRef<HTMLDivElement>(null);
  const helpTriggerRef = useRef<HTMLButtonElement>(null);
  const helpPanelRef = useRef<HTMLDivElement>(null);
  const canFullscreen = Boolean(active && document.fullscreenEnabled && HTMLElement.prototype.requestFullscreen);
  const resolvedSrc = resolveWebEmbedUrl(url);
  const embedIssue = getWebEmbedIssue(url);
  const safeUrl = isSafeEmbeddableUrl(url);
  const bilibiliVideo = isBilibiliVideoEmbedUrl(resolvedSrc);
  const showingBilibiliPage = bilibiliVideo && bilibiliView === 'page';
  const src = showingBilibiliPage ? url : resolvedSrc;
  const domain = hostname(url);
  const bilibiliAction = t(showingBilibiliPage ? 'webEmbedSwitchBilibiliPlayer' : 'webEmbedSwitchBilibiliPage');
  const fullscreenAction = t(isFullscreen ? 'webEmbedExitFullscreen' : 'webEmbedEnterFullscreen');
  const FullscreenIcon = isFullscreen ? Minimize : Maximize;
  const frameKey = `${elementId}:${src}:${refreshRevision}`;
  const { phase, onLoad } = useWebEmbedLoadState(embedIssue ? null : frameKey);
  const frameAllow = bilibiliVideo ? BILIBILI_VIDEO_ALLOW : WEB_EMBED_ALLOW;
  const IssueIcon = embedIssue?.provider === 'youtube'
    ? Youtube
    : embedIssue?.provider === 'unsafe'
      ? ShieldAlert
      : Link2;
  const stopPointer = (event: PointerEvent | MouseEvent) => event.stopPropagation();

  useEffect(() => {
    if (!canFullscreen) return;
    const update = () => setFullscreen(document.fullscreenElement === embedRef.current);
    document.addEventListener('fullscreenchange', update);
    update();
    return () => document.removeEventListener('fullscreenchange', update);
  }, [canFullscreen]);

  useEffect(() => {
    if (helpOpen) helpPanelRef.current?.focus();
  }, [helpOpen]);

  const closeHelp = () => {
    setView((current) => ({ ...current, helpOpen: false }));
    helpTriggerRef.current?.focus();
  };
  const closePreview = () => {
    setView((current) => ({ ...current, helpOpen: false, previewOpen: false }));
    helpTriggerRef.current?.focus();
  };
  const showPreview = () => setView((current) => ({ ...current, helpOpen: false, previewOpen: true }));
  const toggleFullscreen = async (event: MouseEvent<HTMLButtonElement>) => {
    stopPointer(event);
    if (helpOpen) closeHelp();
    setFullscreenError(false);
    try {
      if (document.fullscreenElement === embedRef.current) await document.exitFullscreen();
      else await embedRef.current?.requestFullscreen();
    } catch {
      setFullscreenError(true);
    }
  };

  const refresh = (event: MouseEvent<HTMLButtonElement>) => {
    stopPointer(event);
    if (preview) setView((current) => ({ ...current, previewOpen: false }));
    setRefreshRevision((revision) => revision + 1);
  };

  const openExternally = (event: MouseEvent<HTMLButtonElement>) => {
    stopPointer(event);
    if (!safeUrl) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const exitInteraction = (event: MouseEvent<HTMLButtonElement>) => {
    stopPointer(event);
    if (document.fullscreenElement === embedRef.current) void document.exitFullscreen().catch(() => undefined);
    onExitInteraction?.();
  };

  const toggleBilibiliView = (event: MouseEvent<HTMLButtonElement>) => {
    stopPointer(event);
    if (helpOpen) helpTriggerRef.current?.focus();
    setView((current) => ({ ...current, helpOpen: false, bilibiliView: current.bilibiliView === 'player' ? 'page' : 'player' }));
  };
  const recovery = (action: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
    stopPointer(event);
    action();
  };

  return (
    <div
      ref={embedRef}
      className={`atlas-web-embed ${active ? 'is-active' : ''}`}
      data-web-embed-id={elementId}
      data-interactive={active ? 'true' : 'false'}
      onPointerDown={stopPointer}
      onWheel={(event: WheelEvent<HTMLDivElement>) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && (helpOpen || preview)) {
          event.stopPropagation();
          if (helpOpen) closeHelp();
          else closePreview();
        }
      }}
    >
      {active && (
        <div className="atlas-web-embed__toolbar" role="toolbar" aria-label={t('webEmbedToolbar')}>
          <div className="atlas-web-embed__identity">
            <Globe size={13} aria-hidden="true" />
            <span className="atlas-web-embed__host" title={domain || undefined}>{domain || t('webEmbedInteracting')}</span>
            {bilibiliVideo && <span className="atlas-web-embed__mode">{t(showingBilibiliPage ? 'webEmbedFullVideoPage' : 'webEmbedOfficialPlayer')}</span>}
          </div>
          {!embedIssue && <span className="atlas-web-embed__load-signal" role="status">
            {phase === 'slow' ? t('webEmbedSlow') : phase === 'waiting' ? t('webEmbedWaiting') : ''}
          </span>}
          {fullscreenError && <span className="atlas-web-embed__load-signal" role="status">{t('webEmbedFullscreenUnavailable')}</span>}
          <div className="atlas-web-embed__tools">
            {!embedIssue && (
              <button type="button" onPointerDown={stopPointer} onClick={refresh} aria-label={t('webEmbedRefresh')} title={t('webEmbedRefresh')}>
                <RefreshCw size={14} className={phase === 'waiting' ? 'is-spinning' : ''} />
              </button>
            )}
            {safeUrl && (
              <button type="button" onPointerDown={stopPointer} onClick={openExternally} aria-label={t('webEmbedOpenNewTab')} title={t('webEmbedOpenNewTab')}>
                <ExternalLink size={14} />
              </button>
            )}
            {!embedIssue && compatibility?.preview && !preview && <button className="atlas-web-embed__wide-tool" type="button"
              onPointerDown={stopPointer} onClick={recovery(showPreview)} aria-label={t('webEmbedShowPreview')} title={t('webEmbedShowPreview')}><FileText size={14} /></button>}
            {preview && <button type="button" autoFocus className="atlas-web-embed__selected-tool" onPointerDown={stopPointer} onClick={recovery(closePreview)}
              aria-label={t('webEmbedReturnToPage')} title={t('webEmbedReturnToPage')}><PanelTop size={14} /></button>}
            {bilibiliVideo && (
              <button
                className="atlas-web-embed__wide-tool"
                type="button"
                onPointerDown={stopPointer}
                onClick={toggleBilibiliView}
                aria-label={bilibiliAction}
                title={showingBilibiliPage ? t('webEmbedSwitchPlayerTitle') : t('webEmbedSwitchPageTitle')}
              >
                {showingBilibiliPage ? <Play size={14} /> : <Link2 size={14} />}
              </button>
            )}
            {!embedIssue && canFullscreen && <button className="atlas-web-embed__wide-tool" type="button" onPointerDown={stopPointer} onClick={toggleFullscreen}
              aria-label={fullscreenAction} title={fullscreenAction}><FullscreenIcon size={14} /></button>}
            {!embedIssue && <button ref={helpTriggerRef} type="button" aria-label={t('webEmbedMoreActions')}
              title={t('webEmbedMoreActions')} aria-expanded={helpOpen} aria-controls={helpOpen ? helpId : undefined}
              onPointerDown={stopPointer} onClick={() => helpOpen ? closeHelp() : setView((current) => ({ ...current, helpOpen: true }))}>
              <Ellipsis size={16} aria-hidden="true" />
            </button>}
            <button className="atlas-web-embed__exit" type="button" onPointerDown={stopPointer} onClick={exitInteraction} aria-label={t('webEmbedExit')} title={t('webEmbedExitTitle')}>
              <MousePointer2 size={14} />
            </button>
          </div>
        </div>
      )}

      {active && !embedIssue && helpOpen && <div ref={helpPanelRef} tabIndex={-1} className="atlas-web-embed__load-help" id={helpId} role="note" aria-label={t('webEmbedHelpTitle')}>
        <div className="atlas-web-embed__help-heading">
          <strong>{t('webEmbedHelpTitle')}</strong>
          <button type="button" onPointerDown={stopPointer} onClick={recovery(closeHelp)} aria-label={t('webEmbedCloseHelp')} title={t('webEmbedCloseHelp')}><X size={14} /></button>
        </div>
        <div className="atlas-web-embed__recovery-actions">
          {bilibiliVideo && <button className="atlas-web-embed__compact-action" type="button" onPointerDown={stopPointer} onClick={toggleBilibiliView}>{bilibiliAction}</button>}
          {canFullscreen && <button className="atlas-web-embed__compact-action" type="button" onPointerDown={stopPointer} onClick={toggleFullscreen}>{fullscreenAction}</button>}
          {compatibility?.preview && !preview && <button className="atlas-web-embed__compact-action" type="button" onPointerDown={stopPointer} onClick={recovery(showPreview)}>{t('webEmbedShowPreview')}</button>}
          {preview && <button className="atlas-web-embed__compact-action atlas-web-embed__small-action" type="button" onPointerDown={stopPointer} onClick={recovery(closePreview)}>{t('webEmbedReturnToPage')}</button>}
          {onRestore && <button type="button" onPointerDown={stopPointer} onClick={recovery(onRestore)}>{t('webEmbedRestoreBookmark')}</button>}
        </div>
        {phase === 'slow' && <p>{t('webEmbedSlowDescription')}</p>}
        <p>{t('webEmbedRestrictionsDescription')}</p>
        <p>{t('webEmbedLoadSignalDescription')}</p>
        {compatibility?.id && <>
          <p>{compatibility.reason?.[uiLanguage]}</p>
          <p><a href={getCompatibilityUrl(uiLanguage, compatibility.id)} target="_blank" rel="noopener noreferrer">{t('webEmbedCompatibilityDetails')}</a></p>
        </>}
        <div className="atlas-web-embed__recovery-actions">
          <button type="button" onPointerDown={stopPointer} onClick={refresh}>{t('webEmbedRetry')}</button>
          {safeUrl && <button type="button" onPointerDown={stopPointer} onClick={openExternally}>{t('webEmbedOpenOriginal')}</button>}
        </div>
      </div>}

      <div className="atlas-web-embed__viewport">
        {embedIssue ? (
          <div className={`atlas-web-embed__provider-note is-${embedIssue.provider}-issue`} data-provider={embedIssue.provider} role="note" aria-label={embedIssue.title}>
            <div className="atlas-web-embed__provider-icon"><IssueIcon size={34} strokeWidth={2.2} /></div>
            <div className="atlas-web-embed__provider-copy">
              <span>{embedIssue.provider === 'youtube' ? t('webEmbedYoutubeProvider') : embedIssue.provider === 'bilibili' ? t('webEmbedBilibiliProvider') : t('webEmbedBlockedProvider')}</span>
              <strong>{embedIssue.title}</strong>
              <p>{embedIssue.description}</p>
            </div>
            <div className="atlas-web-embed__provider-formats" aria-label={t('webEmbedSupportedLinks')}>
              {embedIssue.provider === 'youtube' ? (
                <>
                  <span><Link2 size={12} /> {t('webEmbedVideo')}</span>
                  <span><Link2 size={12} /> Shorts</span>
                  <span><Link2 size={12} /> {t('webEmbedLive')}</span>
                  <span><Link2 size={12} /> {t('webEmbedPlaylist')}</span>
                </>
              ) : embedIssue.provider === 'bilibili' ? (
                <>
                  <span><Link2 size={12} /> {t('webEmbedBvVideo')}</span>
                  <span><Link2 size={12} /> {t('webEmbedAvVideo')}</span>
                  <span><Link2 size={12} /> {t('webEmbedPlayerLink')}</span>
                </>
              ) : (
                <span><ShieldAlert size={12} /> {t('webEmbedHttpsOnly')}</span>
              )}
            </div>
            {safeUrl && (
              <button type="button" onPointerDown={stopPointer} onClick={openExternally}>
                <ExternalLink size={14} /> {t('webEmbedOpenNewTab')}
              </button>
            )}
          </div>
        ) : (
          <>
            <iframe
              key={frameKey}
              className="atlas-web-embed__frame"
              src={src}
              title={t('webEmbedIframeTitle', domain || url)}
              scrolling="auto"
              referrerPolicy="strict-origin-when-cross-origin"
              allow={frameAllow}
              sandbox={WEB_EMBED_SANDBOX}
              loading="eager"
              inert={preview ? true : undefined}
              onLoad={onLoad}
            />
          </>
        )}
        {preview && <div className="atlas-web-embed__preview">
          <ReadOnlyPreview source={preview} originalUrl={url} active />
        </div>}

        {!active && (
          <div className="atlas-web-embed__interaction-hint" aria-hidden="true">
            {phase === 'slow' ? t('webEmbedSlow') : t('webEmbedHint')}
          </div>
        )}
      </div>
    </div>
  );
});

export function resolveWebEmbedUrl(link: string): string {
  try {
    const url = new URL(link);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const videoId = url.pathname.split('/').filter(Boolean)[0];
      if (videoId) return youtubeEmbedUrl(videoId, url);
    }

    if (isYoutubeHost(host)) {
      const segments = url.pathname.split('/').filter(Boolean);
      const videoId = url.searchParams.get('v')
        ?? (['shorts', 'embed', 'live'].includes(segments[0] ?? '') ? segments[1] : undefined);
      const playlistId = url.searchParams.get('list');
      if (videoId) return youtubeEmbedUrl(videoId, url);
      if (playlistId) return `https://www.youtube.com/embed?listType=playlist&list=${encodeURIComponent(playlistId)}&playsinline=1&widget_referrer=${encodeURIComponent(YOUTUBE_CLIENT_IDENTITY)}`;
    }

    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const videoId = url.pathname.split('/').filter(Boolean).find((segment) => /^\d+$/.test(segment));
      if (videoId) return `https://player.vimeo.com/video/${videoId}?api=1`;
    }

    if (isBilibiliHost(host)) {
      const bilibili = bilibiliEmbedUrl(url);
      if (bilibili) return bilibili;
    }

    if (host === 'figma.com') {
      return `https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(url.toString())}`;
    }

    if (host === 'val.town' && url.pathname.startsWith('/v/')) {
      url.pathname = url.pathname.replace(/^\/v\//, '/embed/');
      return url.toString();
    }

    return url.toString();
  } catch {
    return link;
  }
}

type WebEmbedIssue = {
  provider: 'youtube' | 'bilibili' | 'unsafe';
  title: string;
  description: string;
};

export function getWebEmbedIssue(link: string): WebEmbedIssue | null {
  if (!isSafeEmbeddableUrl(link)) {
    return {
      provider: 'unsafe',
      title: t('webEmbedBlockedTitle'),
      description: t('webEmbedBlockedDescription'),
    };
  }

  try {
    const url = new URL(link);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    const resolved = resolveWebEmbedUrl(link);

    if (host === 'b23.tv') {
      return {
        provider: 'bilibili',
        title: t('webEmbedBilibiliShortTitle'),
        description: t('webEmbedBilibiliShortDescription'),
      };
    }

    if (!isYoutubeHost(host) && host !== 'youtu.be') return null;
    if (resolved !== url.toString()) return null;

    return {
      provider: 'youtube',
      title: t('webEmbedYoutubeHomeTitle'),
      description: t('webEmbedYoutubeHomeDescription'),
    };
  } catch {
    return null;
  }
}

export function shouldUseNativeExcalidrawEmbed(link: string): boolean {
  try {
    const url = new URL(link);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'gist.github.com') return true;
    if ((host === 'twitter.com' || host === 'x.com') && /\/status\/\d+/.test(url.pathname)) return true;
    return host === 'reddit.com' && /\/comments\//.test(url.pathname);
  } catch {
    return false;
  }
}

function youtubeEmbedUrl(videoId: string, source: URL): string {
  const start = source.searchParams.get('start') ?? source.searchParams.get('t');
  const query = new URLSearchParams({ playsinline: '1', widget_referrer: YOUTUBE_CLIENT_IDENTITY });
  const playlistId = source.searchParams.get('list');
  if (start) query.set('start', String(parseYoutubeTime(start)));
  if (playlistId) query.set('list', playlistId);
  return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?${query.toString()}`;
}

export const YOUTUBE_CLIENT_IDENTITY = 'https://bookmark-atlas.invalid/';

function parseYoutubeTime(value: string) {
  if (/^\d+$/.test(value)) return Number(value);
  const match = value.toLowerCase().match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (!match) return 0;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

function isYoutubeHost(host: string) {
  return host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com';
}

function isBilibiliHost(host: string) {
  return host === 'b23.tv' || host === 'bilibili.com' || host.endsWith('.bilibili.com');
}

function isBilibiliVideoEmbedUrl(link: string) {
  try {
    const url = new URL(link);
    return url.hostname === 'player.bilibili.com'
      && url.pathname === '/player.html'
      && ['bvid', 'aid', 'episodeId'].some((key) => url.searchParams.has(key));
  } catch {
    return false;
  }
}

function bilibiliEmbedUrl(source: URL): string | null {
  const pathname = source.pathname;
  const segments = pathname.split('/').filter(Boolean);
  const query = new URLSearchParams({ autoplay: '0', poster: '1' });
  const bvid = source.searchParams.get('bvid') ?? segments.find((segment) => /^BV[a-zA-Z0-9]+$/.test(segment));
  const aidFromQuery = source.searchParams.get('aid');
  const aidFromPath = segments.find((segment) => /^av\d+$/i.test(segment))?.replace(/^av/i, '');
  const aid = aidFromQuery ?? aidFromPath;
  const episodeId = segments.find((segment) => /^ep\d+$/i.test(segment))?.replace(/^ep/i, '');
  const page = source.searchParams.get('p') ?? source.searchParams.get('page');
  const time = source.searchParams.get('t');
  const cid = source.searchParams.get('cid');

  if (episodeId) query.set('episodeId', episodeId);
  else if (bvid) query.set('bvid', bvid);
  else if (aid) query.set('aid', aid);
  else return null;

  if (cid) query.set('cid', cid);
  if (page) query.set('p', page);
  if (time) query.set('t', time);

  return `https://player.bilibili.com/player.html?${query.toString()}`;
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
