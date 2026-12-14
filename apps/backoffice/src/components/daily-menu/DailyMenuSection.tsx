'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { DailyMenu, DailyMenuContent, DailyMenuCourseKind, DailyMenuWeekDay } from '@hosteleria/api-client';
import { DAILY_MENU_LIMITS, type Allergen } from '@/core/menu/domain';
import { Button } from '@/components/shared/Button';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { Section } from '@/components/shared/Section';
import { Field } from '@/components/ui/Field';
import { Select, SwitchRow, TextInput } from '@/components/ui/inputs';
import { TimePicker } from '@/components/ui/TimePicker';
import { LocaleTabs } from '@/components/space/LocaleTabs';
import { AllergensField, ALLERGEN_LABELS } from '@/components/menu/AllergensField';
import { useEditor } from '@/components/site-editor/EditorContext';
import { showSuccessToast } from '@/lib/api';
import { priceFromForm, priceToForm } from '@/lib/forms/price';
import { useDailyMenu, useSaveDailyMenu } from '@/lib/query/hooks';
import { cn } from '@/lib/utils';

const DAYS: { key: DailyMenuWeekDay; short: string; name: string }[] = [
  { key: 'Mo', short: 'L', name: 'Lunes' }, { key: 'Tu', short: 'M', name: 'Martes' }, { key: 'We', short: 'X', name: 'Miércoles' },
  { key: 'Th', short: 'J', name: 'Jueves' }, { key: 'Fr', short: 'V', name: 'Viernes' }, { key: 'Sa', short: 'S', name: 'Sábado' },
  { key: 'Su', short: 'D', name: 'Domingo' }
];
const COURSE_LABEL: Record<DailyMenuCourseKind, string> = { first: 'Primeros', second: 'Segundos', dessert: 'Postres', drink: 'Bebida', custom: 'Otro grupo' };
const COURSE_ORDER: DailyMenuCourseKind[] = ['first', 'second', 'dessert', 'drink'];
const PRICE_RE = /^\d{1,5}([.,]\d{1,2})?$/;

type I18n = Record<string, string>;
interface ItemForm { name: I18n; note: I18n; allergens: Allergen[] | null }
interface CourseForm { kind: DailyMenuCourseKind; name: I18n; items: ItemForm[] }
interface DayForm { price: string; courses: CourseForm[] }
interface MenuForm {
  enabled: boolean;
  name: I18n;
  price: string;
  includes: I18n;
  note: I18n;
  serveFrom: string;
  serveTo: string;
  days: Partial<Record<DailyMenuWeekDay, DayForm>>;
}

const emptyItem = (): ItemForm => ({ name: {}, note: {}, allergens: null });
const newDay = (): DayForm => ({ price: '', courses: (['first', 'second', 'dessert'] as const).map(kind => ({ kind, name: {}, items: [emptyItem()] })) });
const hasText = (v: I18n | undefined) => Object.values(v ?? {}).some(s => s.trim().length > 0);
const dayHasItems = (d: DayForm | undefined) => Boolean(d?.courses.some(c => c.items.some(i => hasText(i.name))));

function toForm(m: DailyMenu): MenuForm {
  const days: MenuForm['days'] = {};
  for (const { key } of DAYS) {
    const d = m.days[key];
    if (!d) continue;
    days[key] = {
      price: priceToForm(d.price),
      courses: d.courses.map(c => ({
        kind: c.kind,
        name: (c.name ?? {}) as I18n,
        items: c.items.map(i => ({ name: i.name as I18n, note: (i.note ?? {}) as I18n, allergens: i.allergens as Allergen[] | null }))
      }))
    };
  }
  return {
    enabled: m.enabled, name: m.name as I18n, price: priceToForm(m.price), includes: m.includes as I18n, note: m.note as I18n,
    serveFrom: m.serveFrom ?? '', serveTo: m.serveTo ?? '', days
  };
}

const clean = (v: I18n) => Object.fromEntries(Object.entries(v).map(([k, s]) => [k, s.trim()]).filter(([, s]) => s));

function fromForm(f: MenuForm): DailyMenuContent {
  const days: DailyMenuContent['days'] = {};
  for (const { key } of DAYS) {
    const d = f.days[key];
    if (!dayHasItems(d)) continue;
    days[key] = {
      price: priceFromForm(d!.price),
      courses: d!.courses.map(c => ({
        kind: c.kind,
        ...(c.kind === 'custom' ? { name: clean(c.name) } : {}),
        items: c.items.filter(i => hasText(i.name)).map(i => ({
          name: clean(i.name),
          ...(hasText(i.note) ? { note: clean(i.note) } : {}),
          allergens: i.allergens
        }))
      })).filter(c => c.items.length > 0)
    };
  }
  return {
    enabled: f.enabled, name: clean(f.name), price: priceFromForm(f.price), includes: clean(f.includes), note: clean(f.note),
    serveFrom: f.serveFrom || null, serveTo: f.serveTo || null, days
  };
}

function madridToday(): DailyMenuWeekDay {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'Europe/Madrid' }).format(new Date()).slice(0, 2) as DailyMenuWeekDay;
}

/**
 * Menú del día del espacio abierto (una pestaña de la Carta): la semana preparada
 * y, cada mañana, el retoque del día. Guardar deja el borrador; sale en la web con
 * «Publicar cambios», como el resto de la carta.
 */
export function DailyMenuSection() {
  const { restaurant, space } = useEditor();
  const query = useDailyMenu(restaurant.slug, space?.id);
  return (
    <QueryBoundary queries={[query]} skeleton="table">
      {query.data && <DailyMenuEditor key={space!.id} initial={query.data} />}
    </QueryBoundary>
  );
}

function DailyMenuEditor({ initial }: { initial: DailyMenu }) {
  const { restaurant, space, locales, localeNames, defaultLocale } = useEditor();
  const save = useSaveDailyMenu(restaurant.slug, space!.id);
  const [form, setForm] = useState<MenuForm>(() => toForm(initial));
  const [saved, setSaved] = useState(() => JSON.stringify(fromForm(toForm(initial))));
  const [locale, setLocale] = useState(defaultLocale);
  const today = useMemo(madridToday, []);
  const [day, setDay] = useState<DailyMenuWeekDay>(today);
  const [openAllergens, setOpenAllergens] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const payload = useMemo(() => fromForm(form), [form]);
  const dirty = JSON.stringify(payload) !== saved;

  // Avisar al salir con cambios sin guardar (aquí no hay autoguardado).
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = (patch: Partial<MenuForm>) => setForm(f => ({ ...f, ...patch }));
  const setI18n = (v: I18n, text: string): I18n => ({ ...v, [locale]: text });
  const current = form.days[day];
  const updateDay = (fn: (d: DayForm) => DayForm) => setForm(f => ({ ...f, days: { ...f.days, [day]: fn(f.days[day] ?? newDay()) } }));
  const updateCourse = (ci: number, fn: (c: CourseForm) => CourseForm) => updateDay(d => ({ ...d, courses: d.courses.map((c, i) => (i === ci ? fn(c) : c)) }));
  const updateItem = (ci: number, ii: number, fn: (it: ItemForm) => ItemForm) => updateCourse(ci, c => ({ ...c, items: c.items.map((it, i) => (i === ii ? fn(it) : it)) }));

  const filledDays = DAYS.filter(d => dayHasItems(form.days[d.key]));
  const dayName = DAYS.find(d => d.key === day)!.name;
  const localeLabel = (localeNames[locale] ?? locale).toLowerCase();
  const inOther = locale !== defaultLocale;

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (form.price && !PRICE_RE.test(form.price.trim())) next.price = 'Escribe solo el importe, por ejemplo 14,50.';
    for (const d of DAYS) {
      const p = form.days[d.key]?.price;
      if (p && !PRICE_RE.test(p.trim())) next[`price-${d.key}`] = `El precio del ${d.name.toLowerCase()} no es válido.`;
    }
    if (Boolean(form.serveFrom) !== Boolean(form.serveTo)) next.serve = 'Pon la hora de inicio y la de fin, o deja las dos vacías.';
    if (form.enabled && filledDays.length === 0) next.days = 'Escribe los platos de al menos un día para que salga en la web.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSave = async () => {
    if (!validate()) return;
    try {
      const result = await save.mutateAsync(payload);
      setSaved(JSON.stringify(fromForm(toForm(result))));
      showSuccessToast('Menú del día guardado', form.enabled ? 'Sale en tu web al pulsar «Publicar cambios».' : 'Desactivado: al publicar, se quita de tu web.');
    } catch {
      // El hook ya muestra el error.
    }
  };

  const copyFrom = (from: DailyMenuWeekDay) => {
    const src = form.days[from];
    if (src) setForm(f => ({ ...f, days: { ...f.days, [day]: structuredClone(src) } }));
  };

  return (
    <div className="flex flex-col gap-8 pb-24">
      <SwitchRow
        id="dm-enabled"
        label="Ofrecer menú del día"
        hint="Sale arriba de la carta de las mesas (tarjeta NFC o QR), solo el día que toca y con su horario."
        checked={form.enabled}
        onChange={e => set({ enabled: e.target.checked })}
      />

      {locales.length > 1 && (
        <div>
          <LocaleTabs locales={locales} value={locale} onChange={setLocale} names={localeNames} first={defaultLocale} compact />
          {inOther && (
            <p className="-mt-3 text-[13px] text-[color:var(--color-muted)]">
              Estás escribiendo en {localeLabel}. Lo que dejes vacío se lee en {(localeNames[defaultLocale] ?? defaultLocale).toLowerCase()}.
            </p>
          )}
        </div>
      )}

      <Section title="El menú">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="dm-name" label="Nombre" hint="Vacío = «Menú del día» (en cada idioma).">
            {c => <TextInput {...c} value={form.name[locale] ?? ''} placeholder={inOther ? form.name[defaultLocale] : 'Menú del día'} onChange={e => set({ name: setI18n(form.name, e.target.value) })} />}
          </Field>
          <Field id="dm-price" label="Precio" hint="En euros. Si un día cuesta distinto, lo cambias en ese día." error={errors.price} className="max-w-[200px]">
            {c => <TextInput {...c} inputMode="decimal" autoComplete="off" placeholder="0,00" value={form.price} onChange={e => set({ price: e.target.value })} />}
          </Field>
          <Field id="dm-includes" label="Qué incluye" hint="Por ejemplo: pan, bebida y postre o café.">
            {c => <TextInput {...c} value={form.includes[locale] ?? ''} placeholder={inOther ? form.includes[defaultLocale] : undefined} onChange={e => set({ includes: setI18n(form.includes, e.target.value) })} />}
          </Field>
          <Field id="dm-note" label="Nota" hint="Opcional. Por ejemplo: IVA incluido, solo mediodía…">
            {c => <TextInput {...c} value={form.note[locale] ?? ''} placeholder={inOther ? form.note[defaultLocale] : undefined} onChange={e => set({ note: setI18n(form.note, e.target.value) })} />}
          </Field>
        </div>
        <fieldset className="mt-6">
          <legend className="mb-2 text-[13.5px] font-medium text-[color:var(--color-ink-soft)]">Cuándo se sirve</legend>
          <div className="flex flex-wrap items-center gap-3">
            <TimePicker id="dm-from" label="Se sirve desde" value={form.serveFrom} onChange={v => set({ serveFrom: v })} invalid={Boolean(errors.serve)} />
            <span aria-hidden className="text-[color:var(--color-muted)]">a</span>
            <TimePicker id="dm-to" label="Se sirve hasta" value={form.serveTo} onChange={v => set({ serveTo: v })} invalid={Boolean(errors.serve)} />
            {(form.serveFrom || form.serveTo) && (
              <Button variant="ghost" size="sm" onClick={() => set({ serveFrom: '', serveTo: '' })}>Todo el día</Button>
            )}
          </div>
          <p className={cn('mt-2 text-[12.5px]', errors.serve ? 'text-[color:var(--color-danger)]' : 'text-[color:var(--color-muted)]')}>
            {errors.serve ?? (form.serveFrom && form.serveTo ? `De ${form.serveFrom} a ${form.serveTo}. Fuera de esas horas la carta avisa de que hoy ya no se sirve.` : 'Sin horas: se enseña todo el día.')}
          </p>
        </fieldset>
      </Section>

      <Section title="Platos de cada día">
        <div role="tablist" aria-label="Día de la semana" className="mb-5 flex flex-wrap gap-2">
          {DAYS.map(d => {
            const on = d.key === day;
            const filled = dayHasItems(form.days[d.key]);
            return (
              <button
                key={d.key}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls="dm-day-panel"
                id={`dm-tab-${d.key}`}
                onClick={() => { setDay(d.key); setOpenAllergens(null); }}
                className={cn(
                  'relative grid h-12 min-w-12 cursor-pointer place-items-center rounded-full border px-3 text-[14px] font-semibold transition-colors',
                  on ? 'border-transparent bg-[color:var(--color-accent)] text-[color:var(--color-on-accent)]' : 'border-[color:var(--color-border-strong)] text-[color:var(--color-ink)] hover:bg-[color:var(--color-surface-2)]'
                )}
              >
                <span aria-hidden>{d.short}</span>
                <span className="sr-only">{d.name}{d.key === today ? ' (hoy)' : ''}{filled ? ', con platos' : ', sin menú'}</span>
                {filled && <span aria-hidden className={cn('absolute bottom-1.5 h-1 w-1 rounded-full', on ? 'bg-[color:var(--color-on-accent)]' : 'bg-[color:var(--color-accent)]')} />}
                {d.key === today && <span aria-hidden className="absolute -top-2 rounded-full bg-[color:var(--color-surface)] px-1.5 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--color-accent-fg)]">hoy</span>}
              </button>
            );
          })}
        </div>
        {errors.days && <p role="alert" className="mb-4 text-[13px] text-[color:var(--color-danger)]">{errors.days}</p>}

        <div id="dm-day-panel" role="tabpanel" aria-labelledby={`dm-tab-${day}`} className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="m-0 text-[18px] font-semibold text-[color:var(--color-ink)]">{dayName}{day === today ? ' · hoy' : ''}</h4>
            <div className="flex flex-wrap items-center gap-2">
              {filledDays.filter(d => d.key !== day).length > 0 && (
                <Select aria-label={`Copiar en el ${dayName.toLowerCase()} el menú de otro día`} value="" placeholder="Copiar de…" onChange={e => copyFrom(e.target.value as DailyMenuWeekDay)} className="w-[170px]">
                  {filledDays.filter(d => d.key !== day).map(d => <option key={d.key} value={d.key}>{d.name}</option>)}
                </Select>
              )}
              {current && (
                <Button variant="ghost" size="sm" onClick={() => setForm(f => { const days = { ...f.days }; delete days[day]; return { ...f, days }; })}>
                  <Trash2 aria-hidden className="h-4 w-4" /> Sin menú este día
                </Button>
              )}
            </div>
          </div>

          {!current ? (
            <div className="flex flex-col items-start gap-3 rounded-[16px] border border-dashed border-[color:var(--color-border-strong)] p-5">
              <p className="m-0 text-[14px] text-[color:var(--color-ink-soft)]">El {dayName.toLowerCase()} no hay menú del día.</p>
              <Button variant="primary" onClick={() => updateDay(d => d)}><Plus aria-hidden className="h-4 w-4" /> Preparar el menú del {dayName.toLowerCase()}</Button>
            </div>
          ) : (
            <>
              <Field id={`dm-price-${day}`} label={`Precio del ${dayName.toLowerCase()}`} hint="Solo si este día cuesta distinto. Vacío = el precio del menú." error={errors[`price-${day}`]} className="max-w-[220px]">
                {c => <TextInput {...c} inputMode="decimal" autoComplete="off" placeholder={form.price || '0,00'} value={current.price} onChange={e => updateDay(d => ({ ...d, price: e.target.value }))} />}
              </Field>

              {current.courses.map((course, ci) => (
                <fieldset key={ci} className="rounded-[16px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
                  <legend className="sr-only">{course.kind === 'custom' ? course.name[defaultLocale] || 'Otro grupo' : COURSE_LABEL[course.kind]}</legend>
                  <div className="mb-3 flex flex-wrap items-end gap-3">
                    <Select aria-label="Tipo de grupo" value={course.kind} onChange={e => updateCourse(ci, c => ({ ...c, kind: e.target.value as DailyMenuCourseKind }))} className="w-[170px]">
                      {(Object.keys(COURSE_LABEL) as DailyMenuCourseKind[]).map(k => <option key={k} value={k}>{COURSE_LABEL[k]}</option>)}
                    </Select>
                    {course.kind === 'custom' && (
                      <TextInput aria-label={`Nombre del grupo (${localeLabel})`} placeholder={inOther ? course.name[defaultLocale] : 'Por ejemplo: Para picar'} value={course.name[locale] ?? ''} onChange={e => updateCourse(ci, c => ({ ...c, name: setI18n(c.name, e.target.value) }))} className="min-w-[180px] flex-1" />
                    )}
                    <button type="button" onClick={() => updateDay(d => ({ ...d, courses: d.courses.filter((_, i) => i !== ci) }))} className="ml-auto grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[color:var(--color-ink-soft)] hover:bg-[color:var(--color-surface-2)]" aria-label={`Quitar el grupo ${course.kind === 'custom' ? course.name[defaultLocale] || '' : COURSE_LABEL[course.kind]}`}>
                      <Trash2 aria-hidden className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                  <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {course.items.map((item, ii) => {
                      const key = `${day}-${ci}-${ii}`;
                      const itemName = item.name[defaultLocale] || `plato ${ii + 1}`;
                      const allergenSummary = item.allergens === null ? 'Alérgenos: sin informar' : item.allergens.length === 0 ? 'Sin alérgenos' : item.allergens.map(a => ALLERGEN_LABELS[a]).join(', ');
                      return (
                        <li key={ii} className="flex flex-col gap-2 border-b border-[color:var(--color-border)] pb-3 last:border-0 last:pb-0">
                          <div className="flex items-start gap-2">
                            <div className="flex min-w-0 flex-1 flex-col gap-2">
                              <TextInput aria-label={`Plato ${ii + 1} de ${COURSE_LABEL[course.kind].toLowerCase()} (${localeLabel})`} placeholder={inOther ? item.name[defaultLocale] : 'Nombre del plato'} value={item.name[locale] ?? ''} onChange={e => updateItem(ci, ii, it => ({ ...it, name: setI18n(it.name, e.target.value) }))} />
                              <TextInput aria-label={`Descripción de ${itemName} (${localeLabel}, opcional)`} placeholder={inOther ? item.note[defaultLocale] || 'Descripción (opcional)' : 'Descripción (opcional)'} value={item.note[locale] ?? ''} onChange={e => updateItem(ci, ii, it => ({ ...it, note: setI18n(it.note, e.target.value) }))} className="text-[13.5px]" />
                            </div>
                            <button type="button" onClick={() => updateCourse(ci, c => ({ ...c, items: c.items.filter((_, i) => i !== ii) }))} className="grid h-11 w-11 flex-shrink-0 cursor-pointer place-items-center rounded-full text-[color:var(--color-ink-soft)] hover:bg-[color:var(--color-surface-2)]" aria-label={`Quitar ${itemName}`}>
                              <Trash2 aria-hidden className="h-[18px] w-[18px]" />
                            </button>
                          </div>
                          <button type="button" aria-expanded={openAllergens === key} onClick={() => setOpenAllergens(o => (o === key ? null : key))} className="self-start cursor-pointer rounded-full px-2 py-1.5 text-left text-[13px] text-[color:var(--color-accent-fg)] underline-offset-2 hover:underline">
                            {allergenSummary}<span className="sr-only"> de {itemName}. Cambiar</span>
                          </button>
                          {openAllergens === key && (
                            <AllergensField idPrefix={`dm-${key}`} value={item.allergens} onChange={v => updateItem(ci, ii, it => ({ ...it, allergens: v }))} />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {course.items.length < DAILY_MENU_LIMITS.items && (
                    <Button variant="ghost" size="sm" className="mt-2" onClick={() => updateCourse(ci, c => ({ ...c, items: [...c.items, emptyItem()] }))}>
                      <Plus aria-hidden className="h-4 w-4" /> Añadir plato
                    </Button>
                  )}
                </fieldset>
              ))}

              {current.courses.length < DAILY_MENU_LIMITS.courses && (
                <Button
                  variant="secondary"
                  className="self-start"
                  onClick={() => updateDay(d => ({ ...d, courses: [...d.courses, { kind: COURSE_ORDER.find(k => !d.courses.some(c => c.kind === k)) ?? 'custom', name: {}, items: [emptyItem()] }] }))}
                >
                  <Plus aria-hidden className="h-4 w-4" /> Añadir grupo
                </Button>
              )}
            </>
          )}
        </div>
      </Section>

      <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-10 sm:bottom-4 flex flex-wrap items-center justify-end gap-3 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-2 pl-5 shadow-[0_8px_24px_rgb(0_0_0/0.08)]">
        <span role="status" className="mr-auto text-[13px] text-[color:var(--color-ink-soft)]">
          {save.isPending ? 'Guardando…' : dirty ? 'Cambios sin guardar' : 'Guardado · sale en tu web al publicar'}
        </span>
        <Button variant="primary" onClick={onSave} disabled={!dirty || save.isPending}>Guardar</Button>
      </div>
    </div>
  );
}
