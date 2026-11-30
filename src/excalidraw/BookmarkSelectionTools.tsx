import { useEffect, useState } from 'react';
import { AlignHorizontalJustifyCenter, Check, FileText, PanelTop, X } from 'lucide-react';
import { t } from '../i18n';
import { MAX_BOOKMARK_DESCRIPTION_LENGTH, type BookmarkPresentation } from './bookmarkDisplay';
import { bookmarkContentLabels } from './bookmarkContentView';

export type BookmarkDisplayActions = {
  mode: 'card' | 'embed' | 'link';
  reason: string;
  compatibilityUrl: string;
  originalUrl?: string;
  onShow?: () => void;
  onRead?: () => void;
  onRestore?: () => void;
};

type Props = {
  count: number;
  presentation: BookmarkPresentation | 'mixed';
  description: string;
  onPresentation: (presentation: BookmarkPresentation) => void;
  onDescription: (description: string) => void;
  onLayout: () => void;
  onAI?: () => void;
  display?: BookmarkDisplayActions;
};

export function BookmarkSelectionTools({ count, presentation, description, onPresentation, onDescription, onLayout, onAI, display }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(description);
  useEffect(() => { setDraft(description); setEditing(false); }, [description, count]);
  const labels = bookmarkContentLabels();
  return (
    <div data-learning-target="selection-tools" className="atlas-bookmark-tools" role="toolbar" aria-label={t('bookmarkSelectionTools')}>
      <span className="atlas-bookmark-tools__count">{t('selectedBookmarksCount', String(count))}</span>
      {(!display || display.mode === 'card' || display.mode === 'link') && <div className="segmented" role="group" aria-label={t('bookmarkDisplay')}>
        {(['icon', 'compact', 'detailed'] as const).map((value) => (
          <button data-learning-target="presentation-option" type="button" key={value} aria-pressed={presentation === value} className={presentation === value ? 'is-active' : ''}
            onClick={() => onPresentation(value)}>{t(value === 'icon' ? 'bookmarkDisplayIcon' : value === 'compact' ? 'bookmarkDisplayCompact' : 'bookmarkDisplayDetailed')}</button>
        ))}
      </div>}
      {display && <div className="atlas-bookmark-content-tools">
        {display.onShow && <button type="button" onClick={display.onShow}><PanelTop size={15} />{labels.show}</button>}
        {display.onRead && <button type="button" onClick={display.onRead}><PanelTop size={15} />{labels.read}</button>}
        {display.onRestore && <button type="button" onClick={display.onRestore}>{labels.restore}</button>}
        {display.mode === 'link' && display.originalUrl && <a href={display.originalUrl} target="_blank" rel="noopener noreferrer">{labels.original}</a>}
        <details key={display.mode}>
          <summary>{labels.display}</summary>
          <div className="atlas-bookmark-content-tools__panel">
            <strong>{display.mode === 'link' ? labels.original : labels[display.mode]}</strong>
            <p>{display.reason}</p>
            {display.originalUrl && <a href={display.originalUrl} target="_blank" rel="noopener noreferrer">{labels.original}</a>}
            <a href={display.compatibilityUrl} target="_blank" rel="noopener noreferrer">{labels.compatibility}</a>
          </div>
        </details>
      </div>}
      <button type="button" disabled={count !== 1} title={count === 1 ? t('bookmarkDescription') : t('descriptionSelectOne')}
        onClick={() => setEditing((value) => !value)}><FileText size={15} />{t('bookmarkDescription')}</button>
      <button data-learning-target="layout-preview" type="button" disabled={count < 2} onClick={onLayout}><AlignHorizontalJustifyCenter size={15} />{t('previewBookmarkLayout')}</button>
      {onAI && <button data-learning-target="ai-open" type="button" onClick={onAI}>{t('aiOrganize')}</button>}
      {editing && (
        <form className="atlas-bookmark-description" onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') { event.preventDefault(); setEditing(false); }
        }} onSubmit={(event) => { event.preventDefault(); onDescription(draft); setEditing(false); }}>
          <label htmlFor="atlas-bookmark-description">{t('bookmarkDescription')}</label>
          <textarea id="atlas-bookmark-description" value={draft} autoFocus rows={3} onChange={(event) => setDraft(Array.from(event.target.value).slice(0, MAX_BOOKMARK_DESCRIPTION_LENGTH).join(''))} />
          <footer><small>{Array.from(draft).length}/{MAX_BOOKMARK_DESCRIPTION_LENGTH}</small>
            <button type="button" aria-label={t('cancel')} onClick={() => setEditing(false)}><X size={15} /></button>
            <button type="submit"><Check size={15} />{t('save')}</button></footer>
        </form>
      )}
    </div>
  );
}
