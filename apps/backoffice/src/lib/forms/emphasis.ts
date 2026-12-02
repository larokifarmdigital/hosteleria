/** `*x*` = destacar, `**x**` = negrita (solo `rich`); párrafos separados por línea en blanco. Mismo formato que pintan las webs. */

export type EmphasisMode = 'inline' | 'rich';

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inlineToHtml(line: string, rich: boolean): string {
  let html = escapeHtml(line);
  if (rich) html = html.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
  return html.replace(/\*(?=\S)([^*]*?\S)\*/g, '<em>$1</em>');
}

export function splitParagraphs(text: string): string[] {
  return text.replace(/\r\n/g, '\n').split(/\n[ \t]*\n/).map(p => p.trim()).filter(Boolean);
}

export function emphasisToHtml(text: string, mode: EmphasisMode): string {
  const rich = mode === 'rich';
  if (!rich) return `<p>${inlineToHtml(text.replace(/\s*\n\s*/g, ' '), false)}</p>`;
  const paragraphs = splitParagraphs(text);
  if (paragraphs.length === 0) return '<p></p>';
  return paragraphs.map(p => `<p>${p.split('\n').map(l => inlineToHtml(l, true)).join('<br>')}</p>`).join('');
}

interface DocNode {
  type?: string;
  text?: string;
  marks?: { type: string }[];
  content?: DocNode[];
}

/** Envuelve un trozo con su marca dejando fuera los espacios de los bordes (`* x*` no se leería). */
function wrap(text: string, marker: string): string {
  const lead = text.match(/^\s*/)![0];
  const trail = text.slice(lead.length).match(/\s*$/)![0];
  const core = text.slice(lead.length, text.length - trail.length);
  return core ? `${lead}${marker}${core}${marker}${trail}` : text;
}

function paragraphToText(node: DocNode): string {
  const parts: { text: string; mark: '' | 'em' | 'strong' }[] = [];
  for (const child of node.content ?? []) {
    if (child.type === 'hardBreak') { parts.push({ text: '\n', mark: '' }); continue; }
    if (child.type !== 'text' || !child.text) continue;
    // El editor no deja combinar las dos marcas; si llegan juntas, gana la negrita.
    const types = (child.marks ?? []).map(m => m.type);
    const mark = types.includes('bold') ? 'strong' : types.includes('italic') ? 'em' : '';
    const last = parts[parts.length - 1];
    if (last && last.mark === mark) last.text += child.text;
    else parts.push({ text: child.text, mark });
  }
  return parts.map(p => (p.mark === 'strong' ? wrap(p.text, '**') : p.mark === 'em' ? wrap(p.text, '*') : p.text)).join('');
}

export function docToEmphasis(doc: DocNode, mode: EmphasisMode): string {
  const paragraphs = (doc.content ?? []).filter(n => n.type === 'paragraph').map(paragraphToText);
  if (mode === 'inline') return paragraphs.join(' ').replace(/\s*\n\s*/g, ' ').trim();
  return paragraphs.map(p => p.trim()).filter(Boolean).join('\n\n');
}

export function stripEmphasis(text: string): string {
  return text.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '$1').replace(/\*(?=\S)([^*]*?\S)\*/g, '$1');
}


/** Título + parte destacada → un título marcado. */
export function mergeTitleAccent(title: string | undefined, accent: string | undefined): string {
  const t = (title ?? '').trim();
  const a = (accent ?? '').trim();
  if (!a) return t;
  if (t.includes(`*${a}*`)) return t;
  const at = t.lastIndexOf(a);
  if (at >= 0) return `${t.slice(0, at)}*${a}*${t.slice(at + a.length)}`;
  return t ? `${t} *${a}*` : `*${a}*`;
}

/** Párrafo entero entre comillas (cita antigua) → `*«…»*`. */
export function markQuotedParagraphs(body: string): string {
  if (!body) return body;
  const paragraphs = body.replace(/\r\n/g, '\n').split(/(\n[ \t]*\n)/);
  return paragraphs
    .map(p => {
      const trimmed = p.trim();
      if (/^\*.*\*$/s.test(trimmed)) return p;
      return /^[«“"][^]*[»”"]$/.test(trimmed) ? p.replace(trimmed, `*${trimmed}*`) : p;
    })
    .join('');
}
