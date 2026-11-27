import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLanguagePreference } from '../i18n/languagePreference';
import { BookmarkWebContent } from './BookmarkWebContent';

beforeEach(async () => { await setLanguagePreference('en'); });
afterEach(async () => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); await setLanguagePreference('auto'); });

describe('webpage compatibility is supplementary', () => {
  it('keeps a catalogue-restricted page in its ordinary iframe with refresh and open-original controls', () => {
    const url = 'https://platform.qianwenai.com/home/api-keys';
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const { container } = render(<BookmarkWebContent elementId="restricted" url={url} active onExitInteraction={vi.fn()} />);
    const original = container.querySelector('iframe');
    expect(original).toHaveAttribute('src', url);
    expect(open).not.toHaveBeenCalled();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh this embedded page' }));
    const refreshed = container.querySelector('iframe');
    expect(refreshed).not.toBe(original);
    expect(refreshed).toHaveAttribute('src', url);

    fireEvent.click(screen.getByRole('button', { name: 'More webpage actions' }));
    expect(screen.getByRole('note')).toHaveTextContent('Tested account, billing, key management, or sign-in routes restrict framing.');
    expect(screen.getByRole('link', { name: 'View website compatibility' })).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBe(refreshed);
    fireEvent.click(screen.getByRole('button', { name: 'Open in new tab' }));
    expect(open).toHaveBeenCalledWith(url, '_blank', 'noopener,noreferrer');
  });

  it('waits for explicit preview intent and returns to the same original iframe', async () => {
    const url = 'https://github.com/xixi-kitchen/bookmark-atlas';
    const contains = vi.fn(async () => false);
    const request = vi.fn(async () => false);
    vi.stubGlobal('chrome', { permissions: { contains, request } });
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const onExitInteraction = vi.fn();
    const { container, rerender } = render(<BookmarkWebContent elementId="preview" url={url} active onExitInteraction={onExitInteraction} />);
    const original = container.querySelector('iframe');
    expect(original).toHaveAttribute('src', url);
    expect(contains).not.toHaveBeenCalled();
    expect(screen.queryByText('Read-only preview')).not.toBeInTheDocument();

    const help = screen.getByRole('button', { name: 'More webpage actions' });
    const toolbar = screen.getByRole('toolbar');
    fireEvent.click(help);
    expect(contains).not.toHaveBeenCalled();
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Show read-only preview' }));
    expect(await screen.findByRole('button', { name: 'Load preview' })).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBe(original);
    expect(fetcher).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Refresh this embedded page' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open in new tab' })).toBeInTheDocument();

    const back = screen.getByRole('button', { name: 'Return to embedded webpage' });
    expect(back).toHaveFocus();
    fireEvent.click(back);
    expect(help).toHaveFocus();
    expect(screen.queryByText('Read-only preview')).not.toBeInTheDocument();
    expect(container.querySelector('iframe')).toBe(original);
    expect(onExitInteraction).not.toHaveBeenCalled();

    fireEvent.click(help);
    fireEvent.click(within(screen.getByRole('note')).getByRole('button', { name: 'Show read-only preview' }));
    expect(await screen.findByRole('button', { name: 'Load preview' })).toBeInTheDocument();
    rerender(<BookmarkWebContent elementId="preview" url={url} active={false} onExitInteraction={onExitInteraction} />);
    rerender(<BookmarkWebContent elementId="preview" url={url} active onExitInteraction={onExitInteraction} />);
    expect(screen.queryByText('Read-only preview')).not.toBeInTheDocument();
    expect(container.querySelector('iframe')).toBe(original);
  });
});
