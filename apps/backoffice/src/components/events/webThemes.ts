import {
  Archivo, Big_Shoulders, Bodoni_Moda, Commissioner, Cormorant_Garamond, Federant, Figtree, Fraunces,
  Instrument_Sans, Jost, Libre_Baskerville, Onest, Playfair_Display
} from 'next/font/google';

/**
 * Cómo pinta cada web su agenda, para que la vista previa del evento se parezca a la de verdad:
 * colores y letras de su `global.css` y forma de su `sections/Agenda.astro`. Al cambiar el diseño
 * de la agenda de una web, cámbialo también aquí.
 *
 * Las letras van sin precarga: solo se descargan al abrir un evento de ese restaurante.
 */

const federant = Federant({ weight: '400', subsets: ['latin'], display: 'swap', preload: false });
const commissioner = Commissioner({ subsets: ['latin'], display: 'swap', preload: false });
const playfair = Playfair_Display({ subsets: ['latin'], display: 'swap', preload: false });
const instrument = Instrument_Sans({ subsets: ['latin'], display: 'swap', preload: false });
// Casabella usa Fraunces con el eje SOFT a 100 (más redondeada y algo más ancha).
const fraunces = Fraunces({ subsets: ['latin'], axes: ['SOFT'], display: 'swap', preload: false });
const figtree = Figtree({ subsets: ['latin'], display: 'swap', preload: false });
const cormorant = Cormorant_Garamond({ weight: ['500', '600'], subsets: ['latin'], display: 'swap', preload: false });
const baskerville = Libre_Baskerville({ weight: '400', subsets: ['latin'], display: 'swap', preload: false });
const onest = Onest({ subsets: ['latin'], display: 'swap', preload: false });
// La Principal carga Bodoni con su tamaño óptico: a 28 px el navegador lo ajusta solo, como en la web.
const bodoni = Bodoni_Moda({ subsets: ['latin'], axes: ['opsz'], display: 'swap', preload: false });
const archivo = Archivo({ subsets: ['latin'], display: 'swap', preload: false });
// Guixot usa Big Shoulders Display: la misma familia con el tamaño óptico al máximo ('opsz' 72).
const bigShoulders = Big_Shoulders({ subsets: ['latin'], axes: ['opsz'], display: 'swap', preload: false });
const jost = Jost({ subsets: ['latin'], display: 'swap', preload: false });

export interface WebTheme {
  /**
   * La forma de la tarjeta de cada web: `poster` Roure (foto entera con el texto encima), `card` Ocaña
   * (cápsula de fecha que pisa la foto), `tile` Casabella (cuadro verde junto al título), `framed`
   * Pubilla (azul con moldura y placa), `stamp` La Principal (sello rojo sobre la foto), `ticket`
   * Guixot (entrada con troquel). `list` es la fila genérica para un restaurante sin web propia.
   */
  layout: 'poster' | 'card' | 'tile' | 'framed' | 'stamp' | 'ticket' | 'list';
  /** Tercera letra de la web (Pubilla: Libre Baskerville en placas). */
  accentFont?: string;
  /** Fondo de la tarjeta y color del botón principal (`card`). */
  surface?: string;
  cta?: string;
  ctaInk?: string;
  serif: string;
  sans: string;
  bg: string;
  ink: string;
  inkSoft: string;
  muted: string;
  accent: string;
  line: string;
  lineStrong: string;
  cardRadius: number;
  /** Peso de los titulares en su letra. */
  titleWeight: number;
  button: { radius: number; upper: boolean; size: number; border: string };
  /** Ocaña: el mes y el día de la semana van junto al número, en una línea. */
  inlineDate?: boolean;
}

const LIGHT_BUTTON = (ink: string, radius: number, upper: boolean, size: number) => ({ radius, upper, size, border: `color-mix(in srgb, ${ink} 70%, transparent)` });

export const WEB_THEMES: Record<string, WebTheme> = {
  roure: {
    layout: 'poster', serif: federant.className, sans: commissioner.className,
    bg: '#f2eadb', ink: '#171513', inkSoft: '#3a342e', muted: '#5f574e', accent: '#7a4210', line: '#ddd2bd', lineStrong: '#c5b799',
    cardRadius: 6, titleWeight: 400, button: LIGHT_BUTTON('#171513', 4, true, 14)
  },
  ocana: {
    layout: 'card', serif: playfair.className, sans: instrument.className, inlineDate: true,
    surface: '#2a1a20', cta: '#8f2d3c', ctaInk: '#fff6f0',
    bg: '#1a1014', ink: '#f4e9e3', inkSoft: '#dccbc6', muted: '#b29f9e', accent: '#d98a94',
    line: 'rgb(244 233 227 / 0.14)', lineStrong: 'rgb(244 233 227 / 0.32)',
    cardRadius: 20, titleWeight: 500, button: { radius: 999, upper: false, size: 15, border: 'rgb(244 233 227 / 0.32)' }
  },
  casabella: {
    layout: 'tile', serif: fraunces.className, sans: figtree.className,
    bg: '#f6f0e4', ink: '#1c2622', inkSoft: '#33403a', muted: '#56625c', accent: '#0b4a3d', line: '#e1d7c4', lineStrong: '#c9bca2',
    cardRadius: 14, titleWeight: 400, button: LIGHT_BUTTON('#1c2622', 999, false, 15)
  },
  pubilla: {
    layout: 'framed', serif: cormorant.className, sans: onest.className, accentFont: baskerville.className,
    bg: '#f2f4f5', ink: '#13203a', inkSoft: '#2b3a53', muted: '#4c5a70', accent: '#1d4a87', line: '#d5dde3', lineStrong: '#b2bfca',
    cardRadius: 24, titleWeight: 600, button: LIGHT_BUTTON('#13203a', 999, false, 15)
  },
  'la-principal': {
    layout: 'stamp', serif: bodoni.className, sans: archivo.className,
    bg: '#fbfaf8', ink: '#141211', inkSoft: '#383330', muted: '#5b5550', accent: '#d30202', line: '#e7e2dc', lineStrong: '#c9c1b8',
    cardRadius: 14, titleWeight: 500, button: LIGHT_BUTTON('#141211', 999, true, 14)
  },
  guixot: {
    layout: 'ticket', serif: bigShoulders.className, sans: jost.className,
    bg: '#f8f3e4', ink: '#1f0b06', inkSoft: '#3d2a22', muted: '#5f4a40', accent: '#8c1c13', line: '#e5dabd', lineStrong: '#c9b991',
    cardRadius: 18, titleWeight: 800, button: LIGHT_BUTTON('#1f0b06', 6, true, 14)
  }
};

/** Un restaurante sin web propia todavía: la lista con colores neutros. */
export const DEFAULT_WEB_THEME: WebTheme = {
  ...WEB_THEMES.casabella,
  layout: 'list',
  serif: '', sans: '',
  bg: '#faf9f7', ink: '#1a1a1a', inkSoft: '#3a3a3a', muted: '#5a5a5a', accent: '#4a1d6b', line: '#e5e3df', lineStrong: '#cfccc6'
};

export const webThemeFor = (slug: string): WebTheme => WEB_THEMES[slug] ?? DEFAULT_WEB_THEME;
