import catalog from './catalog.json';
import { createCompatibilityMatcher } from './matcher.mjs';

export type CompatibilityLanguage = 'en' | 'zh-CN';
export type CompatibilityMode = 'embed' | 'preview' | 'link';
export type CompatibilityStatus = 'verified' | 'blocked' | 'unverified';
type Labels = Record<CompatibilityLanguage, string>;
export type CompatibilitySource = { kind: 'github' | 'markdown'; url: string };

export type CompatibilityResult = {
  id?: string;
  mode: CompatibilityMode;
  status: CompatibilityStatus;
  title?: Labels;
  reason?: Labels;
  preview?: CompatibilitySource;
};

export type CompatibilityRule = Omit<CompatibilityResult, 'id' | 'title' | 'reason' | 'preview'> & {
  id: string;
  title: Labels;
  reason: Labels;
  hosts: string[];
  path: string;
  preview?: { kind: 'github' } | { kind: 'markdown'; url: string };
};

export const getCompatibility = createCompatibilityMatcher(catalog.rules as CompatibilityRule[]);
const compatibilityIds = new Set(catalog.rules.map(({ id }) => id));
const officialSite = 'https://xixi-kitchen.github.io/bookmark-atlas';

export function getCompatibilityUrl(language: CompatibilityLanguage, id?: string): string {
  const anchor = id && compatibilityIds.has(id) ? `#${id}` : '';
  const runtime = globalThis.chrome?.runtime;
  const manifest = runtime?.getManifest?.();
  const isTest = /-(?:test|sync)\./i.test(manifest?.version_name ?? '') || /\[(?:TEST|SYNC)\]/.test(manifest?.short_name ?? '');
  if (runtime?.getURL && (isTest || import.meta.env.DEV)) {
    return `${runtime.getURL(`site-compatibility/${language}/index.html`)}${anchor}`;
  }
  return `${officialSite}/${language === 'zh-CN' ? 'zh/' : ''}compatibility.html${anchor}`;
}
