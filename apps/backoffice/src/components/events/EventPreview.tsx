'use client';

import { useState } from 'react';
import { CalendarDays, Clock, ImageIcon } from 'lucide-react';
import type { SiteEventButtonKind } from '@hosteleria/api-client';
import { Segmented } from '@/components/ui/Segmented';
import { stripEmphasis } from '@/lib/forms/emphasis';
import { useMediaList } from '@/lib/query/hooks';
import { cn } from '@/lib/utils';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { webThemeFor, type WebTheme } from './webThemes';

/**
 * Cómo quedará el evento mientras se escribe: la tarjeta de la agenda de la web y la publicación
 * en la ficha de Google. Es una aproximación (cada web lo pinta con sus colores y letras); la
 * versión exacta está en la «Vista previa» de la web.
 */

export interface EventPreviewData {
  title: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
  imageAssetId: string | null;
  buttonKind: SiteEventButtonKind | null;
  buttonUrl?: string | null;
  spaceName?: string;
}

interface Props {
  data: EventPreviewData;
  /** Idioma de la pestaña abierta: la web enseña cada idioma. */
  locale: string;
  /** Google solo tiene un idioma: el principal. */
  googleData: EventPreviewData;
  defaultLocale: string;
  restaurantSlug: string;
  restaurantName: string;
  logoUrl?: string | null;
  /** «Reservar» sin reservas pasa a «Llamar» en la web. */
  acceptsBookings: boolean;
  /** Enlace de reservas del restaurante: «Reservar» sin enlace propio lleva ahí (otra página). */
  bookingUrl?: string | null;
}

// Los botones de la web en cada idioma (copia de `eventCopy` en `@hosteleria/utils/events`).
const WEB_BUTTONS: Record<string, Record<SiteEventButtonKind, string>> = {
  es: { book: 'Reservar', info: 'Más información', tickets: 'Entradas', call: 'Llamar' },
  ca: { book: 'Reservar', info: 'Més informació', tickets: 'Entrades', call: 'Trucar' },
  en: { book: 'Book', info: 'More info', tickets: 'Tickets', call: 'Call' },
  fr: { book: 'Réserver', info: "Plus d'infos", tickets: 'Billets', call: 'Appeler' },
  it: { book: 'Prenota', info: 'Più informazioni', tickets: 'Biglietti', call: 'Chiama' },
  de: { book: 'Reservieren', info: 'Mehr Infos', tickets: 'Tickets', call: 'Anrufen' },
  pt: { book: 'Reservar', info: 'Mais informação', tickets: 'Bilhetes', call: 'Ligar' }
};
// Google tiene sus propios botones: «Comprar entradas» va como «Comprar».
const GOOGLE_BUTTON: Record<SiteEventButtonKind, string> = { book: 'Reservar', info: 'Más información', tickets: 'Comprar', call: 'Llamar' };

const webButtons = (locale: string) => WEB_BUTTONS[locale] ?? WEB_BUTTONS.es;
const at = (date: string) => new Date(`${date}T12:00:00Z`);
const intlLocale = (l: string) => (l === 'en' ? 'en-GB' : l);
const fmt = (locale: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(locale), { ...opts, timeZone: 'UTC' });
const clean = (s: string) => s.replace(/\.$/, '');

export function EventPreview({ data, locale, googleData, defaultLocale, restaurantSlug, restaurantName, logoUrl, acceptsBookings, bookingUrl }: Props) {
  const [view, setView] = useState<'web' | 'google'>('web');
  const { data: media } = useMediaList({ restaurantSlug });
  const asset = data.imageAssetId ? media?.find(m => m.id === data.imageAssetId) : undefined;
  const image = asset ? asset.posterUrl ?? asset.publicUrl : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-[13px] font-bold uppercase tracking-[0.08em] text-[color:var(--color-muted)]">Así se verá</p>
        <Segmented
          size="sm"
          label="Dónde ver el evento"
          value={view}
          onChange={setView}
          options={[{ value: 'web', label: 'En tu web' }, { value: 'google', label: 'En Google' }]}
        />
      </div>
      {view === 'web'
        ? <WebCard theme={webThemeFor(restaurantSlug)} data={data} locale={locale} image={image} acceptsBookings={acceptsBookings} bookingUrl={bookingUrl} />
        : <GoogleCard data={googleData} locale={defaultLocale} image={image} restaurantName={restaurantName} logoUrl={logoUrl} />}
      <p className="m-0 text-[12.5px] leading-[1.5] text-[color:var(--color-muted)]">
        {view === 'web'
          ? 'Como en tu web, en el móvil. Para verlo en la página entera, guárdalo y abre la «Vista previa».'
          : 'Google solo usa el idioma principal. Aún no se publica en Google: así saldrá cuando conectemos tu ficha.'}
      </p>
    </div>
  );
}

/**
 * El cartel de la agenda de la web (hoy, el de Roure) con sus medidas y letras exactas: se pinta a
 * 400 px, como en la web, y se reduce con `zoom` para que el texto parta las líneas igual.
 */
interface CardProps { theme: WebTheme; data: EventPreviewData; locale: string; image: string | null; acceptsBookings: boolean; bookingUrl?: string | null }

function WebCard(props: CardProps) {
  // Como el `global.css` de las webs (salvo Ocaña): titulares en líneas equilibradas y párrafos sin viudas.
  if (props.theme.layout === 'card') return <WebCardBody {...props} />;
  return <div className="[&_h3]:[text-wrap:balance] [&_p]:[text-wrap:pretty]"><WebCardBody {...props} /></div>;
}

function WebCardBody(props: CardProps) {
  if (props.theme.layout === 'poster') return <PosterCard {...props} />;
  if (props.theme.layout === 'card') return <NightCard {...props} />;
  if (props.theme.layout === 'tile') return <TileCard {...props} />;
  if (props.theme.layout === 'framed') return <FramedCard {...props} />;
  if (props.theme.layout === 'stamp') return <StampCard {...props} />;
  if (props.theme.layout === 'ticket') return <TicketCard {...props} />;
  return <ListCard {...props} />;
}

/** Lo que enseñan las dos formas: textos ya resueltos como en la web. */
function cardTexts({ data, locale, acceptsBookings, bookingUrl }: CardProps) {
  const start = data.startDate;
  const multiDay = !!start && !!data.endDate && data.endDate !== start && !isOvernight(data);
  return {
    start,
    title: stripEmphasis(data.title).trim(),
    // Texto plano, igual que en la web.
    text: data.description.trim(),
    day: start ? fmt(locale, { day: 'numeric' }).format(at(start)) : '',
    month: start ? clean(fmt(locale, { month: 'short' }).format(at(start))) : '',
    weekday: start ? clean(fmt(locale, { weekday: 'short' }).format(at(start))) : '',
    days: multiDay ? rangeText(data, locale) : '',
    // «mié · 21:00–23:30» o «vie · 9 dic – 12 dic · Todo el día», como `when()` de la web.
    when: start ? [clean(fmt(locale, { weekday: 'short' }).format(at(start))), multiDay && rangeText(data, locale), hoursText(data, locale)].filter(Boolean).join(' · ') : 'Sin fecha',
    hours: start ? hoursText(data, locale) : '',
    button: data.buttonKind ? (data.buttonKind === 'book' && !acceptsBookings ? webButtons(locale).call : webButtons(locale)[data.buttonKind]) : null,
    // Como en la web: un botón que abre otra página lleva la flecha ↗.
    external: data.buttonKind === 'info' || data.buttonKind === 'tickets'
      || (data.buttonKind === 'book' && acceptsBookings && !!(data.buttonUrl || bookingUrl))
  };
}

/**
 * La tarjeta de Ocaña (`sections/Agenda.astro`), a 400 px como en la web y reducida con `zoom`:
 * foto arriba, fecha en una cápsula granate que la pisa y el texto debajo.
 */
function NightCard(props: CardProps) {
  const { theme: t, data, image } = props;
  const x = cardTexts(props);
  const display = { fontWeight: t.titleWeight, letterSpacing: '-0.01em' };
  const date = x.start ? (
    <span
      className={cn('inline-flex min-h-[56px] items-center gap-2.5 self-start rounded-full pl-[18px] pr-5', image && 'absolute left-6 top-0 -translate-y-1/2')}
      style={{ background: t.cta, color: t.ctaInk, boxShadow: `0 0 0 4px ${t.surface}, 0 10px 24px -12px rgb(0 0 0 / 0.7)` }}
    >
      <span className={cn('text-[30px] leading-none', t.serif)} style={display}>{x.day}</span>
      <span className="text-[12px] font-semibold uppercase leading-tight tracking-[0.16em]">{x.month}<br />{x.weekday}</span>
    </span>
  ) : null;
  return (
    <div className="mx-auto w-[400px] [zoom:0.9]">
      <article
        aria-label="Vista previa en la web"
        className={cn('flex flex-col overflow-hidden border', t.sans)}
        style={{ background: t.surface, color: t.ink, borderColor: t.line, borderRadius: t.cardRadius }}
      >
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="aspect-[4/3] w-full object-cover" />
        )}
        <div className={cn('relative flex flex-col px-6 pb-7', image ? 'pt-11' : 'pt-7')}>
          {date}
          <p className={cn('m-0 text-[12.5px] font-semibold uppercase tracking-[0.14em]', !image && x.start && 'mt-5')} style={{ color: t.accent }}>
            {x.start ? (x.days ? `${x.days} · ${x.hours}` : x.hours) : 'Sin fecha'}
          </p>
          <h3 className={cn('m-0 mt-2 text-[28px] leading-[1.15] [overflow-wrap:anywhere]', t.serif)} style={{ ...display, color: x.title ? t.ink : t.muted }}>
            {x.title || 'Título del evento'}
          </h3>
          {data.spaceName && (
            <p className="m-0 mt-3">
              <span className="inline-flex min-h-[34px] items-center rounded-full border px-3.5 text-[14px] font-semibold leading-none" style={{ borderColor: t.lineStrong, color: t.inkSoft }}>{data.spaceName}</span>
            </p>
          )}
          {x.text && <p className="m-0 mt-3 line-clamp-3 text-[16px] leading-relaxed" style={{ color: t.inkSoft }}>{x.text}</p>}
          {x.button && (
            <div className="pt-6">
              <span className="inline-flex min-h-[50px] items-center gap-2.5 rounded-full px-[26px] text-[15px] font-semibold tracking-[0.01em]" style={{ background: t.cta, color: t.ctaInk, boxShadow: '0 10px 28px -14px rgb(143 45 60 / 0.9)' }}>
                {x.button} {x.external ? <ArrowUpRight aria-hidden className="h-[18px] w-[18px]" /> : <ArrowRight aria-hidden className="h-[18px] w-[18px]" />}
              </span>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}

/*
 * Tarjetas de Casabella, Pubilla, La Principal y Guixot: copia de su `sections/Agenda.astro`,
 * a 400 px y reducidas con `zoom` como las demás. Colores tomados de su `global.css`.
 */

/** `CtaButton` de la web: cápsula de 52 px que siempre lleva «→» (también si abre otra página). */
function WebButton({ label, bg, fg, radius = 999, upper = false }: { label: string; bg: string; fg: string; radius?: number; upper?: boolean }) {
  return (
    <span
      className={cn('inline-flex min-h-[52px] items-center justify-center gap-2.5 border px-7 font-semibold leading-none', upper ? 'text-[14px] uppercase tracking-[0.14em]' : 'text-[15px] tracking-[0.01em]')}
      style={{ background: bg, color: fg, borderColor: bg, borderRadius: radius }}
    >
      {label} <span aria-hidden>→</span>
    </span>
  );
}

const Shell = ({ children }: { children: React.ReactNode }) => <div className="mx-auto w-[400px] [zoom:0.9]">{children}</div>;
const Img = ({ src, className }: { src: string; className: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={src} alt="" className={className} />
);
const placeholderTitle = (title: string) => title || 'Título del evento';

/** Casabella: crema, foto arriba y la fecha en un cuadro verde junto al título. */
function TileCard(props: CardProps) {
  const { theme: t, data, image } = props;
  const x = cardTexts(props);
  return (
    <Shell>
      <article aria-label="Vista previa en la web" className={cn('flex flex-col overflow-hidden border', t.sans)} style={{ background: '#fcf9f2', borderColor: t.line, borderRadius: t.cardRadius, color: t.ink }}>
        {image && <Img src={image} className="aspect-[16/10] w-full object-cover" />}
        <div className="flex flex-col px-6 pb-7 pt-6">
          <div className="flex items-start gap-4">
            <span className="grid h-[72px] w-[68px] flex-none place-items-center content-center rounded-[12px] leading-none text-white" style={{ background: t.accent }}>
              {x.start ? (
                <>
                  <span className={cn('text-[34px] tabular-nums', t.serif)} style={{ fontVariationSettings: "'SOFT' 100, 'WONK' 0" }}>{x.day}</span>
                  <span className="mt-1 text-[11px] font-bold uppercase tracking-[0.16em]">{x.month}</span>
                </>
              ) : <CalendarDays aria-hidden className="h-7 w-7" />}
            </span>
            <div className="min-w-0">
              <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: '#34604f' }}>{x.when}</p>
              <h3 className={cn('m-0 mt-1.5 line-clamp-3 text-[26px] font-normal leading-[1.15] [overflow-wrap:anywhere]', t.serif)} style={{ color: x.title ? t.ink : t.muted, fontVariationSettings: "'SOFT' 100, 'WONK' 0" }}>{placeholderTitle(x.title)}</h3>
            </div>
          </div>
          {data.spaceName && (
            <p className="m-0 mt-4"><span className="inline-flex min-h-[30px] items-center rounded-full px-3 text-[13.5px] font-semibold" style={{ background: '#e1ebe4', color: t.accent }}>{data.spaceName}</span></p>
          )}
          {x.text && <p className="m-0 mt-4 line-clamp-3 text-[16px] leading-[1.6]" style={{ color: t.inkSoft }}>{x.text}</p>}
          {x.button && <div className="pt-6"><WebButton label={x.button} bg={t.accent} fg="#fff" /></div>}
        </div>
      </article>
    </Shell>
  );
}

/** Pubilla: azul noche con moldura crema, foto enmarcada y la fecha en una placa del rótulo. */
function FramedCard(props: CardProps) {
  const { theme: t, data, image } = props;
  const x = cardTexts(props);
  const when = [x.days, x.hours].filter(Boolean).join(' · ');
  const leaf = (
    <span
      className={cn('block w-[84px] overflow-hidden rounded-[10px] text-center', image && 'absolute left-7 top-0 -translate-y-[62%]')}
      style={{ background: '#f4ecdc', boxShadow: '0 0 0 4px #fbfcfc, 0 14px 28px -14px rgb(16 44 82 / 0.55)' }}
    >
      {x.start ? (
        <>
          <span className={cn('block py-1.5 text-[11px] uppercase tracking-[0.16em] text-white', t.accentFont)} style={{ background: '#b3261e' }}>{x.month}</span>
          <span className={cn('block pt-3 text-[32px] leading-none [font-variant-numeric:lining-nums_tabular-nums]', t.accentFont)} style={{ color: '#102c52' }}>{x.day}</span>
          <span className="mt-1.5 block pb-2.5 text-[11.5px] font-semibold uppercase tracking-[0.12em]" style={{ color: t.muted }}>{x.weekday}</span>
        </>
      ) : <span className="grid h-[84px] place-items-center" style={{ color: '#b3261e' }}><CalendarDays aria-hidden className="h-7 w-7" /></span>}
    </span>
  );
  return (
    <Shell>
      <article
        aria-label="Vista previa en la web"
        className={cn('relative flex flex-col border', t.sans)}
        style={{ background: '#fbfcfc', borderColor: t.line, borderRadius: t.cardRadius, color: t.ink, boxShadow: '0 1px 0 rgb(16 44 82 / 0.04), 0 22px 44px -30px rgb(16 44 82 / 0.45)' }}
      >
        {image && <div className="relative p-2.5"><Img src={image} className="aspect-[16/10] w-full rounded-[16px] object-cover" /></div>}
        <div className={cn('relative flex flex-col px-7 pb-7', image ? 'pt-14' : 'pt-7')}>
          {leaf}
          {when && (
            <p className={cn('m-0 flex items-center gap-2 text-[14px] font-semibold tabular-nums', !image && 'mt-5')} style={{ color: t.accent }}>
              <Clock aria-hidden className="h-[17px] w-[17px] shrink-0" />{when}
            </p>
          )}
          <h3 className={cn('m-0 mt-2.5 line-clamp-3 text-[26px] font-normal leading-[1.12] [overflow-wrap:anywhere]', t.serif)} style={{ color: x.title ? t.ink : t.muted }}>{placeholderTitle(x.title)}</h3>
          {data.spaceName && (
            <p className="m-0 mt-3">
              <span className="inline-flex min-h-[30px] items-center rounded-full px-3 text-[13.5px] font-semibold" style={{ background: '#dce7f4', color: t.accent }}>{data.spaceName}</span>
            </p>
          )}
          {x.text && <p className="m-0 mt-3 line-clamp-3 text-[16px] leading-[1.6]" style={{ color: t.inkSoft }}>{x.text}</p>}
          {x.button && <div className="pt-6"><WebButton label={x.button} bg={t.accent} fg="#ffffff" /></div>}
        </div>
      </article>
    </Shell>
  );
}

/** La Principal: blanca, la fecha en un sello rojo sobre la foto y Bodoni en el título. */
function StampCard(props: CardProps) {
  const { theme: t, data, image } = props;
  const x = cardTexts(props);
  return (
    <Shell>
      <article aria-label="Vista previa en la web" className={cn('flex flex-col overflow-hidden border bg-white', t.sans)} style={{ borderColor: t.line, borderRadius: t.cardRadius, color: t.ink }}>
        <div className="relative">
          {image ? <Img src={image} className="aspect-[4/3] w-full object-cover" /> : <div className="h-[92px]" style={{ background: '#121110' }} />}
          <span className="absolute left-5 top-5 grid min-w-[70px] place-items-center rounded-[10px] px-3 py-2.5 text-center leading-none text-white shadow-[0_10px_24px_-12px_rgb(0_0_0/0.6)]" style={{ background: t.accent }}>
            {x.start ? (
              <>
                <span className={cn('text-[36px] font-semibold tabular-nums', t.serif)}>{x.day}</span>
                <span className="mt-1 text-[11px] font-bold uppercase tracking-[0.2em]">{x.month}</span>
              </>
            ) : <CalendarDays aria-hidden className="h-7 w-7" />}
          </span>
        </div>
        <div className="flex flex-col px-6 pb-7 pt-6">
          <p className="m-0 text-[12.5px] font-bold uppercase tracking-[0.18em]" style={{ color: t.accent }}>{x.when}</p>
          <h3 className={cn('m-0 mt-2 line-clamp-3 text-[28px] font-semibold leading-[1.12] [overflow-wrap:anywhere]', t.serif)} style={{ color: x.title ? t.ink : t.muted }}>{placeholderTitle(x.title)}</h3>
          {data.spaceName && <p className="m-0 mt-2 text-[14px] font-semibold">{data.spaceName}</p>}
          {x.text && <p className="m-0 mt-3 line-clamp-3 text-[16px] leading-[1.6]" style={{ color: t.inkSoft }}>{x.text}</p>}
          {x.button && <div className="pt-6"><WebButton label={x.button} bg={t.accent} fg="#fff" upper /></div>}
        </div>
      </article>
    </Shell>
  );
}

const DISPLAY_OPSZ = { fontVariationSettings: "'opsz' 72" };

/** Guixot: una entrada de concierto en negro y crema, con troquel entre la fecha y el texto. */
function TicketCard(props: CardProps) {
  const { theme: t, data, image } = props;
  const x = cardTexts(props);
  const cream = '#f9f3bd';
  return (
    <Shell>
      <article aria-label="Vista previa en la web" className={cn('flex flex-col overflow-hidden', t.sans)} style={{ background: '#160100', color: cream, borderRadius: t.cardRadius }}>
        {image && <Img src={image} className="aspect-[16/10] w-full object-cover" />}
        <div className="flex gap-5 px-6 pb-7 pt-6">
          <span className={cn('flex w-[58px] flex-none flex-col items-center text-center uppercase leading-[0.85]', t.serif)} style={DISPLAY_OPSZ}>
            {x.start ? (
              <>
                <span className="text-[52px] font-extrabold tabular-nums">{x.day}</span>
                <span className="mt-1 text-[20px] font-bold tracking-[0.04em]">{x.month}</span>
              </>
            ) : <CalendarDays aria-hidden className="h-8 w-8" />}
          </span>
          <div aria-hidden className="w-0 flex-none border-l-2 border-dashed" style={{ borderColor: 'rgb(249 243 189 / 0.35)' }} />
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="m-0 text-[12.5px] font-semibold uppercase tracking-[0.16em]" style={{ color: '#ffb48a' }}>{x.when}</p>
            <h3 className={cn('m-0 mt-1.5 line-clamp-3 text-[30px] font-extrabold uppercase leading-[1] tracking-[0.01em] [overflow-wrap:anywhere]', t.serif, !x.title && 'opacity-60')} style={DISPLAY_OPSZ}>{placeholderTitle(x.title)}</h3>
            {data.spaceName && <p className="m-0 mt-2 text-[14px] font-semibold">{data.spaceName}</p>}
            {x.text && <p className="m-0 mt-3 line-clamp-3 text-[15.5px] leading-[1.6]" style={{ color: 'rgb(249 243 189 / 0.85)' }}>{x.text}</p>}
            {x.button && <div className="pt-6"><WebButton label={x.button} bg={cream} fg="#160100" radius={6} upper /></div>}
          </div>
        </div>
      </article>
    </Shell>
  );
}

/**
 * La fila genérica (restaurante sin web propia) tal como sale en el móvil: fecha a la izquierda,
 * texto y botón a la derecha y la foto debajo a todo el ancho.
 */
function ListCard(props: CardProps) {
  const { theme: t, data, image } = props;
  const x = cardTexts(props);
  const titleStyle = { fontWeight: t.titleWeight };
  return (
    <div
      aria-label="Vista previa en la web"
      role="group"
      className={cn('mx-auto w-full max-w-[390px] rounded-[10px] px-5 py-6', t.sans)}
      style={{ background: t.bg, color: t.ink }}
    >
      <div className="grid gap-y-5 border-y py-6" style={{ borderColor: t.line, borderTopColor: t.lineStrong }}>
        <div className={cn('grid gap-x-5 gap-y-4', t.inlineDate ? 'grid-cols-1' : 'grid-cols-[auto_minmax(0,1fr)]')}>
          {x.start ? (
            t.inlineDate ? (
              <p className="m-0 flex items-baseline gap-3 leading-none">
                <span className={cn('text-[52px] leading-none', t.serif)} style={{ color: t.accent, fontWeight: t.titleWeight }}>{x.day}</span>
                <span className="text-[12px] font-semibold uppercase tracking-[0.16em]" style={{ color: t.muted }}>{x.month} · {x.weekday}</span>
              </p>
            ) : (
              <p className="m-0 flex flex-col items-start leading-none">
                <span className={cn('text-[44px] leading-[0.9] tabular-nums', t.serif)} style={{ color: t.accent, fontWeight: t.titleWeight }}>{x.day}</span>
                <span className="mt-2 text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: t.inkSoft }}>{x.month}</span>
                <span className="mt-1 text-[13px] uppercase tracking-[0.12em]" style={{ color: t.inkSoft }}>{x.weekday}</span>
              </p>
            )
          ) : (
            <CalendarDays aria-hidden className="h-8 w-8" style={{ color: t.muted }} />
          )}
          <div className="min-w-0">
            <h3 className={cn('m-0 text-[26px] leading-[1.15] [overflow-wrap:anywhere]', t.serif)} style={{ ...titleStyle, color: x.title ? t.ink : t.muted }}>
              {x.title || 'Título del evento'}
            </h3>
            <p className="m-0 mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px]" style={{ color: t.inkSoft }}>
              {!x.start && <span>Sin fecha</span>}
              {x.days && <span>{x.days}</span>}
              {x.hours && <span className="tabular-nums">{x.hours}</span>}
              {data.spaceName && (
                <span className="inline-flex min-h-[30px] items-center rounded-full border px-3 text-[13.5px] font-semibold" style={{ borderColor: t.lineStrong, color: t.ink }}>{data.spaceName}</span>
              )}
            </p>
            {x.text && <p className="m-0 mt-4 whitespace-pre-line text-[16px] leading-[1.65]" style={{ color: t.inkSoft }}>{x.text}</p>}
            {x.button && (
              <span
                className={cn('mt-6 inline-flex min-h-[50px] items-center gap-2.5 border-[1.5px] px-6 font-semibold leading-none', t.button.upper ? 'uppercase tracking-[0.14em]' : 'tracking-[0.01em]')}
                style={{ borderRadius: t.button.radius, fontSize: t.button.size, borderColor: t.button.border, color: t.ink }}
              >
                {x.button} {x.external ? <ArrowUpRight aria-hidden className="h-4 w-4" /> : <ArrowRight aria-hidden className="h-4 w-4" />}
              </span>
            )}
          </div>
        </div>
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="aspect-[4/3] w-full object-cover" style={{ borderRadius: t.cardRadius }} />
        )}
      </div>
    </div>
  );
}

function PosterCard({ theme, data, locale, image, acceptsBookings }: CardProps) {
  const webSerif = { className: theme.serif };
  const webSans = { className: theme.sans };
  const title = stripEmphasis(data.title).trim();
  // Texto plano, igual que en la web.
  const text = data.description.trim();
  const start = data.startDate;
  const multiDay = !!start && !!data.endDate && data.endDate !== start && !isOvernight(data);
  const button = data.buttonKind
    ? (data.buttonKind === 'book' && !acceptsBookings ? webButtons(locale).call : webButtons(locale)[data.buttonKind])
    : null;
  // Como en la web: «mié · 9 dic – 29 dic · todo el día» o «mié · 21:00–23:30».
  const when = start
    ? [clean(fmt(locale, { weekday: 'short' }).format(at(start))), multiDay && rangeText(data, locale), hoursText(data, locale)].filter(Boolean).join(' · ')
    : 'Sin fecha';
  return (
    <div className="mx-auto w-[400px] [zoom:0.9]">
      <article
        aria-label="Vista previa en la web"
        className={cn('relative aspect-[4/5] w-full overflow-hidden rounded-[6px] bg-[#1d201c] text-[#f5efe3]', webSans.className)}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div aria-hidden className="absolute inset-x-0 top-0 grid h-1/2 place-items-center text-[#f5efe3]/40"><ImageIcon className="h-8 w-8" /></div>
        )}
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgb(23_21_19/0.25)_0%,rgb(23_21_19/0)_22%,rgb(23_21_19/0.55)_42%,rgb(23_21_19/0.9)_58%,rgb(23_21_19/0.96)_100%)]" />
        {start ? (
          <span className="absolute left-4 top-4 grid min-w-[64px] place-items-center rounded-[4px] bg-[#f5efe3] px-3 py-2 text-center leading-none text-[#171513] shadow-lg">
            <span className={cn('text-[34px] tabular-nums text-[#7a4210]', webSerif.className)}>{fmt(locale, { day: 'numeric' }).format(at(start))}</span>
            <span className="mt-1 text-[11px] font-bold uppercase tracking-[0.18em]">{clean(fmt(locale, { month: 'short' }).format(at(start)))}</span>
          </span>
        ) : (
          <span className="absolute left-4 top-4 grid h-[64px] w-[64px] place-items-center rounded-[4px] bg-[#f5efe3] text-[#171513]/50 shadow-lg"><CalendarDays aria-hidden className="h-7 w-7" /></span>
        )}
        <div className="absolute inset-x-0 bottom-0 p-[28px] [&_:is(p,h3)]:[text-shadow:0_1px_2px_rgb(0_0_0/0.6)]">
          <p className="m-0 text-[13px] font-semibold uppercase leading-[1.5] tracking-[0.16em] text-[#e8c98f]">{when}</p>
          <h3 className={cn('m-0 mt-2 line-clamp-3 text-[32px] font-normal leading-[1.1] [overflow-wrap:anywhere]', webSerif.className, !title && 'text-[#f5efe3]/60')}>
            {title || 'Título del evento'}
          </h3>
          {data.spaceName && <p className="m-0 mt-2 text-[14px] font-semibold">{data.spaceName}</p>}
          {text && <p className="m-0 mt-2 line-clamp-3 text-[15px] leading-[1.55] text-[#f5efe3]/95">{text}</p>}
          {button && (
            <span className="mt-5 inline-flex min-h-[52px] items-center gap-2.5 rounded-[4px] border-[1.5px] border-[#f5efe3] bg-[#f5efe3] px-7 text-[14px] font-semibold uppercase leading-none tracking-[0.16em] text-[#1d201c]">
              {button} <span aria-hidden>→</span>
            </span>
          )}
        </div>
      </article>
    </div>
  );
}

function GoogleCard({ data, locale, image, restaurantName, logoUrl }: { data: EventPreviewData; locale: string; image: string | null; restaurantName: string; logoUrl?: string | null }) {
  const title = stripEmphasis(data.title).trim();
  const text = stripEmphasis(data.description).trim();
  return (
    <article aria-label="Vista previa en Google" className="overflow-hidden rounded-[12px] border border-[#dadce0] bg-white text-[#202124] [font-family:Roboto,Arial,sans-serif]">
      <div className="flex items-center gap-2.5 px-4 pb-2.5 pt-3.5">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
        ) : (
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-[#e8eaed] text-[13px] font-medium">{restaurantName.slice(0, 1)}</span>
        )}
        <div className="min-w-0 leading-tight">
          <p className="m-0 truncate text-[14px] font-medium">{restaurantName}</p>
          <p className="m-0 text-[12px] text-[#5f6368]">Ahora mismo</p>
        </div>
      </div>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="aspect-[4/3] w-full object-cover" />
      ) : (
        <div aria-hidden className="grid aspect-[4/3] w-full place-items-center bg-[#f1f3f4] text-[#80868b]"><ImageIcon className="h-8 w-8" /></div>
      )}
      <div className="px-4 pb-4 pt-3">
        <h3 className={cn('m-0 text-[16px] font-medium leading-[1.3] [overflow-wrap:anywhere]', !title && 'text-[#80868b]')}>{title || 'Título del evento'}</h3>
        <p className="m-0 mt-1 text-[13px] text-[#5f6368]">{data.startDate ? googleWhen(data, locale) : 'Sin fecha'}</p>
        {text && <p className="m-0 mt-2 line-clamp-3 whitespace-pre-line text-[13.5px] leading-[1.45]">{text}</p>}
        {data.buttonKind && (
          <span className="mt-2.5 inline-block text-[14px] font-medium text-[#1a73e8]">{GOOGLE_BUTTON[data.buttonKind]}</span>
        )}
      </div>
    </article>
  );
}

function isOvernight(d: EventPreviewData): boolean {
  if (d.allDay || !d.startDate || !d.endDate || !d.startTime || !d.endTime) return false;
  const next = at(d.startDate);
  next.setUTCDate(next.getUTCDate() + 1);
  return d.endDate === next.toISOString().slice(0, 10) && d.endTime <= d.startTime;
}

const ALL_DAY: Record<string, string> = { es: 'Todo el día', ca: 'Tot el dia', en: 'All day', fr: 'Toute la journée', it: 'Tutto il giorno', de: 'Ganztägig', pt: 'Todo o dia' };

function hoursText(d: EventPreviewData, locale: string): string {
  if (d.allDay || !d.startTime) return ALL_DAY[locale] ?? ALL_DAY.es;
  return d.endTime ? `${d.startTime}–${d.endTime}` : d.startTime;
}

function rangeText(d: EventPreviewData, locale: string): string {
  const short = fmt(locale, { day: 'numeric', month: 'short' });
  return `${short.format(at(d.startDate!))} – ${short.format(at(d.endDate!))}`;
}

/** Como lo enseña Google: «16 dic, 21:00 – 16 dic, 23:30» o «16 dic – 18 dic». */
function googleWhen(d: EventPreviewData, locale: string): string {
  const short = fmt(locale, { day: 'numeric', month: 'short' });
  const s = short.format(at(d.startDate!));
  const e = short.format(at(d.endDate ?? d.startDate!));
  if (d.allDay || !d.startTime) return `${s} – ${e}`;
  return `${s}, ${d.startTime} – ${e}, ${d.endTime ?? d.startTime}`;
}
