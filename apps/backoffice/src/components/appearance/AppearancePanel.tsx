'use client';

import { useEffect, useId, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/shared/Button';
import { Pill } from '@/components/shared/Pill';
import { Segmented, radioArrows } from '@/components/ui/Segmented';
import { BACKGROUNDS, PALETTES, contrastReport, isHex, normHex, palettesThatFit, suggestPrimary, type Appearance } from '@/lib/appearance';
import { useAppearance } from './AppearanceProvider';

const fmt = (n: number) => n.toFixed(1).replace('.', ',');
const CARD = 'surface-card rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 sm:p-6';

function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-center gap-2 border-t border-[color:var(--color-border)] py-3.5 first-of-type:border-t-0 first-of-type:pt-0 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
      {htmlFor
        ? <label htmlFor={htmlFor} className="cursor-pointer font-medium text-[color:var(--color-ink-soft)]">{label}</label>
        : <span className="font-medium text-[color:var(--color-ink-soft)]">{label}</span>}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Color en hex; solo se aplica si es válido. */
function HexField({ id, value, onChange, placeholder, hint, ok }: { id: string; value: string; onChange: (v: string | null) => void; placeholder?: string; hint?: string; ok?: boolean }) {
  const [text, setText] = useState(value);
  useEffect(() => { setText(value); }, [value]);
  return (
    <div>
      <div className="flex items-center gap-2.5">
        <input
          id={id}
          value={text}
          placeholder={placeholder}
          spellCheck={false}
          onChange={e => { const v = e.target.value.trim(); setText(v); if (isHex(v)) onChange(normHex(v)); else if (!v) onChange(null); }}
          className="h-10 w-[128px] rounded-[var(--radius-sm)] border border-[color:var(--color-control)] bg-[color:var(--color-surface)] px-3 font-mono text-[16px] sm:text-[14px]"
        />
        <input
          type="color"
          aria-label="Elegir en la rueda de colores"
          value={isHex(text) ? normHex(text) : placeholder && isHex(placeholder) ? normHex(placeholder) : '#000000'}
          onChange={e => onChange(e.target.value)}
          className="h-10 w-10 cursor-pointer rounded-full border border-[color:var(--color-border-strong)] bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0"
        />
      </div>
      {hint && <p className={cn('m-0 mt-1.5 text-[12.5px]', ok === false ? 'text-[color:var(--color-danger)]' : 'text-[color:var(--color-ok-fg)]')}>{hint}</p>}
    </div>
  );
}

function Range({ id, value, min, max, unit, onChange }: { id: string; value: number; min: number; max: number; unit: string; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-3">
      <input id={id} type="range" min={min} max={max} value={value} onChange={e => onChange(Number(e.target.value))} className="h-6 flex-1 cursor-pointer accent-[color:var(--color-accent)]" />
      <output htmlFor={id} className="tabular min-w-[56px] rounded-full bg-[color:var(--color-surface-2)] px-2 py-0.5 text-center text-[13px] font-semibold">{value}{unit}</output>
    </div>
  );
}

function PrimaryFix({ appearance, onPick }: { appearance: Appearance; onPick: (patch: Appearance, el?: HTMLElement | null) => void }) {
  const tone = suggestPrimary(appearance);
  const report = contrastReport(appearance);
  if (report.onPrimary.ratio >= 4.5 && report.primaryVsBg >= 3) return null;
  const fits = palettesThatFit(appearance).filter(p => p.id !== appearance.palette);
  const problem = report.primaryVsBg < 3 ? 'se confunde con el fondo' : 'el texto encima no se lee bien';
  return (
    <div role="note" className="mt-3 rounded-[var(--radius)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-3.5 text-[13.5px]">
      <p className="m-0 font-semibold text-[color:var(--color-ink)]">Este color {problem}. Puedes:</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {tone && (
          <Button size="sm" onClick={e => onPick({ primary: tone, palette: 'custom' }, e.currentTarget)}>
            <span aria-hidden className="h-3.5 w-3.5 rounded-full ring-2 ring-[color:var(--color-on-accent)]" style={{ background: tone }} />
            Usar un tono parecido ({tone})
          </Button>
        )}
        {fits.slice(0, 3).map(p => (
          <Button key={p.id} size="sm" onClick={e => onPick({ palette: p.id, primary: p.primary, secondary: p.secondary }, e.currentTarget)}>
            <span aria-hidden className="h-3.5 w-3.5 rounded-full" style={{ background: p.primary }} />
            Paleta {p.name}
          </Button>
        ))}
      </div>
      {!tone && fits.length === 0 && <p className="m-0 mt-2 text-[color:var(--color-muted)]">Prueba con otro fondo o con el tema claro.</p>}
    </div>
  );
}

export function AppearancePanel() {
  const { appearance: a, update, reset } = useAppearance();
  const ids = useId();
  const report = contrastReport(a);
  const set = (patch: Appearance, origin?: HTMLElement | null) => update(patch, origin);
  const palette = PALETTES.some(p => p.id === a.palette) ? a.palette : 'custom';

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="grid grid-cols-1 items-start gap-[18px] xl:grid-cols-2">
      <section data-enter="card" aria-labelledby={`${ids}-colors`} className={CARD}>
        <h2 id={`${ids}-colors`} className="m-0 mb-4 text-[18px] font-medium">Colores</h2>
        <Row label="Tema">
          <Segmented label="Tema" value={a.theme} onChange={(v, el) => set({ theme: v }, el)} options={[
            { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Oscuro' }, { value: 'system', label: 'Del sistema' }
          ]} />
        </Row>
        <Row label="Paleta">
          <div role="radiogroup" aria-label="Paleta" className="flex flex-wrap gap-2" onKeyDown={radioArrows}>
            {PALETTES.map(p => (
              <button key={p.id} type="button" role="radio" aria-checked={palette === p.id} tabIndex={palette === p.id || (palette === 'custom' && p.id === PALETTES[0].id) ? 0 : -1}
                onClick={() => set({ palette: p.id, primary: p.primary, secondary: p.secondary })}
                className={cn('inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border bg-[color:var(--color-surface)] py-1 pl-2 pr-3.5 font-medium transition-[border-color,box-shadow]',
                  palette === p.id ? 'border-[color:var(--color-accent)] shadow-[0_0_0_2px_var(--color-accent)]' : 'border-[color:var(--color-border-strong)] hover:bg-[color:var(--color-surface-2)]')}>
                <span aria-hidden className="inline-flex"><i className="h-[18px] w-[18px] rounded-full" style={{ background: p.primary }} /><i className="-ml-1.5 h-[18px] w-[18px] rounded-full ring-2 ring-[color:var(--color-surface)]" style={{ background: p.secondary }} /></span>
                {p.name}
              </button>
            ))}
            {palette === 'custom' && <Pill variant="accent">Personalizada</Pill>}
          </div>
        </Row>
        <Row label="Principal" htmlFor={`${ids}-p`}>
          <HexField id={`${ids}-p`} value={a.primary} onChange={v => v && set({ primary: v, palette: 'custom' })}
            ok={report.onPrimary.ratio >= 4.5 && report.primaryVsBg >= 3}
            hint={`Texto encima en ${report.onPrimary.color} (${fmt(report.onPrimary.ratio)}:1) · ${report.primaryVsBg >= 3 ? 'se distingue del fondo' : 'apenas se distingue del fondo'} (${fmt(report.primaryVsBg)}:1)`} />
          <PrimaryFix appearance={a} onPick={(patch, el) => set(patch, el)} />
        </Row>
        <Row label="Secundario" htmlFor={`${ids}-s`}>
          <HexField id={`${ids}-s`} value={a.secondary} onChange={v => v && set({ secondary: v, palette: 'custom' })}
            ok={report.onSecondary.ratio >= 4.5}
            hint={`Texto encima en ${report.onSecondary.color} (${fmt(report.onSecondary.ratio)}:1)${report.secondaryAdjusted ? ' · en este fondo se usa un tono más visible' : ''}`} />
        </Row>
        <Row label="Fondo">
          <Segmented label="Fondo" value={a.background} onChange={v => set({ background: v, customBackground: null })} options={BACKGROUNDS.map(b => ({
            value: b.id, label: <><span aria-hidden className="h-3 w-3 rounded-full ring-1 ring-[color:var(--color-border-strong)]" style={{ background: b.light }} />{b.name}</>
          }))} />
        </Row>
        <Row label="Fondo propio" htmlFor={`${ids}-b`}>
          <HexField id={`${ids}-b`} value={a.customBackground ?? ''} placeholder="#f6f6f5" onChange={v => set({ customBackground: v })}
            hint={a.customBackground ? `Fondo ${report.darkBackground ? 'oscuro' : 'claro'}: el texto pasa a ${report.darkBackground ? 'claro' : 'oscuro'} solo` : 'Vacío: se usa el fondo de arriba'} />
        </Row>
      </section>
      <section data-enter="card" aria-labelledby={`${ids}-shape`} className={CARD}>
        <h2 id={`${ids}-shape`} className="m-0 mb-4 text-[18px] font-medium">Lectura y forma</h2>
        <Row label="Tamaño del texto">
          <Segmented label="Tamaño del texto" value={a.textSize} onChange={v => set({ textSize: v })} options={[
            { value: 'sm', label: 'S' }, { value: 'md', label: 'M' }, { value: 'lg', label: 'L' }, { value: 'xl', label: 'XL' }
          ]} />
        </Row>
        <Row label="Brillo" htmlFor={`${ids}-g`}><Range id={`${ids}-g`} value={a.glow} min={0} max={100} unit=" %" onChange={v => set({ glow: v })} /></Row>
        <Row label="Letra de títulos">
          <Segmented label="Letra de títulos" value={a.headingFont} onChange={v => set({ headingFont: v })} options={[{ value: 'urbanist', label: 'Urbanist' }, { value: 'oswald', label: 'Oswald' }]} />
        </Row>
        <Row label="Estilo">
          <Segmented label="Estilo" value={a.style} onChange={v => set({ style: v })} options={[{ value: 'solid', label: 'Sólido' }, { value: 'glass', label: 'Cristal' }]} />
        </Row>
        <Row label="Redondez" htmlFor={`${ids}-r`}><Range id={`${ids}-r`} value={a.radius} min={4} max={28} unit=" px" onChange={v => set({ radius: v })} /></Row>
        <Row label="Densidad">
          <Segmented label="Densidad" value={a.density} onChange={v => set({ density: v })} options={[{ value: 'comfortable', label: 'Cómoda' }, { value: 'compact', label: 'Compacta' }]} />
        </Row>
        <Row label="Anillo de foco" htmlFor={`${ids}-f`}><Range id={`${ids}-f`} value={a.focusRing} min={2} max={5} unit=" px" onChange={v => set({ focusRing: v })} /></Row>
        <Row label="Movimiento">
          <Segmented label="Movimiento" value={a.motion} onChange={v => set({ motion: v })} options={[{ value: 'full', label: 'Completo' }, { value: 'calm', label: 'Calmado' }]} />
        </Row>
      </section>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius)] bg-[color:var(--color-surface-2)] px-4 py-3 text-[13.5px] text-[color:var(--color-muted)]">
        Cambia un ajuste y todo el backoffice lo sigue. Se guarda en tu cuenta.
        <Button size="sm" className="ml-auto" onClick={e => reset(e.currentTarget)}><RotateCcw aria-hidden className="h-4 w-4" />Restablecer</Button>
      </div>
    </div>
  );
}
