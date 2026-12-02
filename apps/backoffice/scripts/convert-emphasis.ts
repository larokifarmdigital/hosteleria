// Convierte textos antiguos al formato `*destacado*` solo en el BORRADOR (se verá al volver a publicar).
// `pnpm content:emphasis [--apply]`; el segundo va contra producción. Repetible.
import { config } from 'dotenv';
config({ path: '.env.local' });

import { neon } from '@neondatabase/serverless';
import { markQuotedParagraphs, mergeTitleAccent } from '@/lib/forms/emphasis';

type I18n = Record<string, string | undefined>;
type Json = unknown;

const apply = process.argv.includes('--apply');
const sql = neon(process.env.DATABASE_URL!);

const isI18n = (v: Json): v is I18n => !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(x => x === undefined || typeof x === 'string');

function mergeAccents(node: Json, path: string, changes: string[]): Json {
  if (Array.isArray(node)) return node.map((n, i) => mergeAccents(n, `${path}[${i}]`, changes));
  if (!node || typeof node !== 'object') return node;
  const out: Record<string, Json> = { ...(node as Record<string, Json>) };
  for (const key of Object.keys(out)) {
    const accentKey = `${key}Accent`;
    const accent = out[accentKey];
    if (isI18n(out[key]) && isI18n(accent) && Object.values(accent).some(v => v?.trim())) {
      const title = out[key] as I18n;
      const merged: I18n = { ...title };
      for (const code of new Set([...Object.keys(title), ...Object.keys(accent)])) {
        const next = mergeTitleAccent(title[code], accent[code]);
        if (next !== (title[code] ?? '')) { merged[code] = next; changes.push(`${path}.${key}.${code}: «${title[code] ?? ''}» + «${accent[code] ?? ''}» → «${next}»`); }
      }
      out[key] = merged;
      out[accentKey] = {};
    } else if (key.endsWith('Accent')) {
      continue;
    } else {
      out[key] = mergeAccents(out[key], path ? `${path}.${key}` : key, changes);
    }
  }
  return out;
}

function markQuotes(about: Json, changes: string[]): Json {
  if (!about || typeof about !== 'object') return about;
  const a = about as { body?: I18n };
  if (!isI18n(a.body)) return about;
  const body: I18n = { ...a.body };
  for (const [code, text] of Object.entries(a.body)) {
    if (!text) continue;
    const next = markQuotedParagraphs(text);
    if (next !== text) { body[code] = next; changes.push(`about.body.${code}: párrafo entre comillas → destacado`); }
  }
  return { ...a, body };
}

const RESTAURANT_COLUMNS = ['home_blocks', 'about', 'groups', 'faq', 'seo', 'ui_texts'] as const;
const SPACE_COLUMNS = ['hero', 'manifesto'] as const;

async function main() {
  console.log(apply ? '── Aplicando ──' : '── En seco (sin guardar). Para guardar: --apply ──');
  const restaurants = await sql`select id, slug, home_blocks, about, groups, faq, seo, ui_texts from restaurants order by slug`;
  for (const r of restaurants) {
    const changes: string[] = [];
    const next: Record<string, Json> = {};
    for (const col of RESTAURANT_COLUMNS) {
      let value = mergeAccents(r[col], col, changes);
      if (col === 'about') value = markQuotes(value, changes);
      next[col] = value;
    }
    const spaces = await sql`select id, slug, hero, manifesto from spaces where restaurant_id = ${r.id} order by "order"`;
    const spaceNext: { id: string; slug: string; values: Record<string, Json>; changes: string[] }[] = [];
    for (const s of spaces) {
      const sc: string[] = [];
      const values: Record<string, Json> = {};
      for (const col of SPACE_COLUMNS) values[col] = mergeAccents(s[col], `${s.slug}.${col}`, sc);
      spaceNext.push({ id: s.id as string, slug: s.slug as string, values, changes: sc });
    }
    const total = changes.length + spaceNext.reduce((n, s) => n + s.changes.length, 0);
    console.log(`\n${r.slug}: ${total === 0 ? 'nada que cambiar' : `${total} cambio${total === 1 ? '' : 's'}`}`);
    for (const c of changes) console.log(`  · ${c}`);
    for (const s of spaceNext) for (const c of s.changes) console.log(`  · ${c}`);
    if (!apply || total === 0) continue;
    if (changes.length > 0) {
      await sql`update restaurants set home_blocks = ${JSON.stringify(next.home_blocks)}::jsonb, about = ${JSON.stringify(next.about)}::jsonb,
        groups = ${JSON.stringify(next.groups)}::jsonb, faq = ${JSON.stringify(next.faq)}::jsonb, seo = ${JSON.stringify(next.seo)}::jsonb,
        ui_texts = ${JSON.stringify(next.ui_texts)}::jsonb where id = ${r.id}`;
    }
    for (const s of spaceNext) {
      if (s.changes.length === 0) continue;
      await sql`update spaces set hero = ${JSON.stringify(s.values.hero)}::jsonb, manifesto = ${JSON.stringify(s.values.manifesto)}::jsonb where id = ${s.id}`;
    }
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
