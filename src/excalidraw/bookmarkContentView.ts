import { getCommonBounds, newElementWith } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { getUiLanguage } from '../i18n';
import { isEditableBookmark } from './bookmarkCommands';

type CardSize = { width: number; height: number };
export type BookmarkContentMode = 'card' | 'auto';
// Keep old preview markers readable so saved bookmark tiles can still restore their card size.
type BookmarkContentView = { mode: 'auto' | 'preview'; previousSize?: CardSize };
export type BookmarkCanvasRequest = { bookmarkId: string; mode: BookmarkContentMode };

const READING_SIZE = { width: 960, height: 640 };

function isCardSize(data: unknown): data is CardSize {
  if (!data || typeof data !== 'object') return false;
  const dimensions = data as CardSize;
  return Number.isFinite(dimensions.width) && dimensions.width > 0
    && Number.isFinite(dimensions.height) && dimensions.height > 0;
}

export function getBookmarkContentView(element: Pick<ExcalidrawElement, 'customData'>): BookmarkContentView | null {
  const data = element.customData?.bookmarkAtlasContent as Partial<BookmarkContentView> | undefined;
  if (data?.mode !== 'auto' && data?.mode !== 'preview') return null;
  return { mode: data.mode, ...(isCardSize(data.previousSize) ? { previousSize: data.previousSize } : {}) };
}

export function hasInlineBookmarkContent(element: Pick<ExcalidrawElement, 'width' | 'height' | 'angle'>) {
  return element.width >= 480 && element.height >= 320 && !element.angle;
}

function canExpand(element: ExcalidrawElement, elements: readonly ExcalidrawElement[]) {
  if (element.frameId || element.groupIds.length || element.boundElements?.length || element.angle) return false;
  const maxX = element.x + Math.max(element.width, READING_SIZE.width);
  const maxY = element.y + Math.max(element.height, READING_SIZE.height);
  return elements.every((other) => {
    if (other.id === element.id || other.isDeleted) return true;
    const [x1, y1, x2, y2] = getCommonBounds([other]);
    return maxX <= x1 || maxY <= y1 || element.x >= x2 || element.y >= y2;
  });
}

/** Only one element enters the scene update, preserving the bookmark and its Excalidraw relationships. */
export function changeBookmarkContentView(
  elements: readonly ExcalidrawElement[],
  elementId: string,
  mode: BookmarkContentMode,
  allowExpansion: boolean,
): readonly ExcalidrawElement[] {
  const byId = new Map(elements.map((element) => [element.id, element]));
  const element = byId.get(elementId);
  if (!element || !isEditableBookmark(element, byId)) return elements;
  const current = getBookmarkContentView(element);
  if ((current?.mode ?? 'card') === mode) return elements;

  const customData: Record<string, unknown> = { ...element.customData };
  let size: Partial<CardSize> = {};
  if (mode === 'card') {
    delete customData.bookmarkAtlasContent;
    // An arrow may have been bound after expansion. Leave its target geometry
    // intact while returning to the original bookmark presentation.
    if (!element.boundElements?.length) size = current?.previousSize ?? {};
  } else {
    const expand = allowExpansion && !hasInlineBookmarkContent(element) && canExpand(element, elements);
    if (expand) size = { width: Math.max(element.width, READING_SIZE.width), height: Math.max(element.height, READING_SIZE.height) };
    const previousSize = current?.previousSize ?? (expand ? { width: element.width, height: element.height } : undefined);
    customData.bookmarkAtlasContent = { mode, ...(previousSize ? { previousSize } : {}) } satisfies BookmarkContentView;
  }
  const updated = newElementWith(element, { ...size, customData });
  return elements.map((candidate) => candidate === element ? updated : candidate);
}

export function bookmarkContentLabels() {
  return getUiLanguage() === 'zh-CN' ? {
    show: '在画板显示', display: '显示方式', card: '书签卡', embed: '嵌入网页',
    read: '展开阅读', restore: '恢复书签卡', close: '收起', original: '打开原页', compatibility: '查看此页面的兼容性',
    viewOnly: '此页面可在原站查看。', unverified: '此页面尚未验证，可直接尝试嵌入。',
    blocked: '画板更新中，稍后再试。',
  } : {
    show: 'Show on canvas', display: 'Display mode', card: 'Bookmark card', embed: 'Embed webpage',
    read: 'Expand to read', restore: 'Restore bookmark card', close: 'Collapse', original: 'Open original', compatibility: 'View website compatibility',
    viewOnly: 'Open this page on its original site.', unverified: 'This page is untested. You can try embedding it.',
    blocked: 'The canvas is updating. Try again shortly.',
  };
}
