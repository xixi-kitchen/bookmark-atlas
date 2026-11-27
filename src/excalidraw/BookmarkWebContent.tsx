import { useEffect, useId, useMemo, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { getUiLanguage } from '../i18n';
import { getCompatibility } from '../webCompatibility/rules';
import { bookmarkContentLabels } from './bookmarkContentView';
import { WebEmbed } from './WebEmbed';
import './BookmarkWebContent.css';

type Props = {
  elementId: string;
  url: string;
  active: boolean;
  onExitInteraction: () => void;
  onRestore?: () => void;
  uiLanguage?: ReturnType<typeof getUiLanguage>;
};

export function BookmarkWebContent({ elementId, url, active, onExitInteraction, onRestore, uiLanguage = getUiLanguage() }: Props) {
  const compatibility = useMemo(() => getCompatibility(url), [url]);
  return <WebEmbed elementId={elementId} url={url} active={active} uiLanguage={uiLanguage}
    onExitInteraction={onExitInteraction} onRestore={onRestore} compatibility={compatibility} />;
}

export function BookmarkContentDialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);
  return (
    <dialog ref={dialog} className="atlas-bookmark-content-dialog" aria-labelledby={headingId}
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header>
        <h2 id={headingId}>{title}</h2>
        <button type="button" className="icon-button" aria-label={bookmarkContentLabels().close} onClick={onClose}><X size={18} /></button>
      </header>
      <div className="atlas-bookmark-content-dialog__body">{children}</div>
    </dialog>
  );
}
