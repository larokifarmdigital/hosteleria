/** `*x*` = destacar, `**x**` = negrita; las webs pintan <em>/<strong>, nunca los asteriscos. */

export interface EmphasisPart {
  text: string;
  em?: boolean;
  strong?: boolean;
}

const TOKEN = /(\*\*[^*]+?\*\*|\*[^*]+?\*)/g;

export function emphasisParts(text: string | null | undefined): EmphasisPart[] {
  if (!text) return [];
  const parts: EmphasisPart[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) parts.push({ text: text.slice(last, at) });
    const raw = m[0];
    if (raw.startsWith('**')) parts.push({ text: raw.slice(2, -2), strong: true });
    else parts.push({ text: raw.slice(1, -1), em: true });
    last = at + raw.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts.filter(p => p.text.length > 0);
}

export function stripEmphasis(text: string | null | undefined): string {
  return emphasisParts(text).map(p => p.text).join('');
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, ch => ESCAPES[ch]);

export function emphasisToHtml(text: string | null | undefined, opts: { emClass?: string; strongClass?: string } = {}): string {
  const em = opts.emClass ? ` class="${escapeHtml(opts.emClass)}"` : '';
  const strong = opts.strongClass ? ` class="${escapeHtml(opts.strongClass)}"` : '';
  return emphasisParts(text)
    .map(p => (p.strong ? `<strong${strong}>${escapeHtml(p.text)}</strong>` : p.em ? `<em${em}>${escapeHtml(p.text)}</em>` : escapeHtml(p.text)))
    .join('');
}

/** Compat. hasta publicar la conversión: lee la «parte destacada» antigua o «…» como si llevara `*…*`. */
export function withLegacyAccent(title: string | null | undefined, accent?: string | null): string {
  const base = (title ?? '').trim();
  if (/\*[^*]+\*/.test(base)) return base;
  const quoted = base.replace(/«([^»]+)»/g, '*$1*');
  if (quoted !== base) return quoted;
  const a = (accent ?? '').trim();
  if (!a) return base;
  if (!base) return `*${a}*`;
  if (base.endsWith(a)) return `${base.slice(0, -a.length)}*${a}*`;
  return `${base} *${a}*`;
}
