import { describe, expect, it } from 'vitest';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { createBookmarkElement, getBookmarkElementData } from './bookmarkElements';
import { changeBookmarkContentView, getBookmarkContentView, hasInlineBookmarkContent } from './bookmarkContentView';

function makeBookmark(id = 'tile', x = 20, y = 40) {
  return createBookmarkElement({ id: 'native-' + id, title: 'Existing bookmark', url: 'https://example.com/article', type: 'bookmark' }, { x, y }, {
    id, folderPath: 'Work / References', presentation: 'compact',
  });
}

describe('bookmark content view', () => {
  it('changes a bookmark in place and recovers its original size and data', () => {
    const card = makeBookmark();
    const withDescription: ExcalidrawElement = { ...card, customData: {
      ...card.customData,
      bookmarkAtlas: { ...card.customData!.bookmarkAtlas, description: 'Keep this note.' },
      unrelated: 'keep',
    } };
    const converted = changeBookmarkContentView([withDescription], card.id, 'auto', true)[0]!;
    expect(converted).toMatchObject({ id: card.id, link: card.link, x: card.x, y: card.y });
    expect(getBookmarkContentView(converted)?.mode).toBe('auto');
    expect(hasInlineBookmarkContent(converted)).toBe(true);
    expect(getBookmarkElementData(converted)).toEqual(getBookmarkElementData(withDescription));
    expect(converted.customData?.unrelated).toBe('keep');
    const restored = changeBookmarkContentView([converted], card.id, 'card', false)[0]!;
    expect(getBookmarkContentView(restored)).toBeNull();
    expect(restored).toMatchObject({ id: card.id, x: card.x, y: card.y, width: card.width, height: card.height });
    expect(restored.customData).toEqual(withDescription.customData);
  });

  it('leaves bounds and relationships alone if content would overlap or a card is grouped, framed or bound', () => {
    const card = makeBookmark();
    const near = makeBookmark('near', 600, 125);
    const blockers = [
      { card, others: [near] },
      { card: { ...card, groupIds: ['group'] }, others: [] },
      { card: { ...card, frameId: 'frame' }, others: [] },
      { card: { ...card, boundElements: [{ id: 'arrow', type: 'arrow' as const }] }, others: [] },
    ];
    for (const item of blockers) {
      const [target, other] = changeBookmarkContentView([item.card, ...item.others], card.id, 'auto', true);
      expect(target).toMatchObject({ width: card.width, height: card.height, groupIds: item.card.groupIds, frameId: item.card.frameId, boundElements: item.card.boundElements });
      expect(getBookmarkContentView(target!)?.mode).toBe('auto');
      expect(hasInlineBookmarkContent(target!)).toBe(false);
      expect(other).toBe(item.others[0]);
    }
  });

  it('refuses changes to a locked or deleted card, or to a card inside a locked frame', () => {
    const card = makeBookmark();
    const locked = { ...card, locked: true };
    expect(changeBookmarkContentView([locked], card.id, 'auto', true)[0]).toBe(locked);
    const deleted = { ...card, isDeleted: true };
    expect(changeBookmarkContentView([deleted], card.id, 'auto', true)[0]).toBe(deleted);
    const inside = { ...card, frameId: 'frame' };
    const frame: ExcalidrawElement = { ...card, id: 'frame', locked: true };
    expect(changeBookmarkContentView([inside, frame], card.id, 'auto', true)[0]).toBe(inside);
  });
});
