import { withLegacyAccent } from '@hosteleria/i18n-utils';

export function accentTitle(text: string, legacyAccent?: string | null): string {
  const marked = withLegacyAccent(text, legacyAccent);
  if (/\*[^*]+\*/.test(marked)) return marked;
  const [first, ...rest] = marked.split(' ');
  return first ? [`*${first}*`, ...rest].join(' ') : marked;
}
