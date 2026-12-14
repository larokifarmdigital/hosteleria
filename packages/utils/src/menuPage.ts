// Página de carta para las tarjetas NFC (y QR) de las mesas: `/carta`, `/<espacio>/carta` y sus idiomas.

export interface MenuPageCopy {
  /** Título de la página y de la pestaña. */
  title: string;
  /** Enlace a la web completa. */
  website: string;
  /** Aviso para leer la carta en otro idioma: recibe el nombre del idioma (en ese idioma). */
  readIn: (language: string) => string;
  /** Nombre del índice de secciones. */
  sections: string;
  language: string;
  wines: string;
  drinks: string;
  glass: string;
  bottle: string;
  allergens: string;
  filterTitle: string;
  filterHint: string;
  apply: string;
  clear: string;
  close: string;
  /** Etiqueta del botón de la miniatura: abre la foto en grande. */
  viewPhoto: (dish: string) => string;
  /** «Sin gluten, lácteos»: lo que se está ocultando. */
  hiding: (list: string) => string;
  /** Plato sin alérgenos informados, con el filtro puesto. */
  ask: string;
  noAllergens: string;
  /** Aviso al final de la carta. */
  notice: string;
  /** Todo oculto por el filtro. */
  nothingLeft: string;
}

const COPY: Record<string, MenuPageCopy> = {
  es: {
    title: 'Carta', website: 'Ver la web', readIn: l => `Ver la carta en ${l}`, sections: 'Secciones de la carta', language: 'Idioma',
    wines: 'Vinos', drinks: 'Bebidas', glass: 'Copa', bottle: 'Botella', allergens: 'Alérgenos', filterTitle: 'Filtrar por alérgenos',
    filterHint: 'Oculta los platos que lleven:', apply: 'Aplicar', clear: 'Quitar filtro', close: 'Cerrar', viewPhoto: d => `Ver la foto de ${d}`, hiding: l => `Sin ${l}`,
    ask: 'Pregunta al personal por sus alérgenos', noAllergens: 'Sin alérgenos',
    notice: 'Si tienes alguna alergia o intolerancia, avísanos antes de pedir: te informamos de cada plato.',
    nothingLeft: 'Ningún plato cumple el filtro. Pregunta al personal: te ayudamos a elegir.'
  },
  ca: {
    title: 'Carta', website: 'Veure el web', readIn: l => `Veure la carta en ${l}`, sections: 'Seccions de la carta', language: 'Idioma',
    wines: 'Vins', drinks: 'Begudes', glass: 'Copa', bottle: 'Ampolla', allergens: 'Al·lèrgens', filterTitle: 'Filtrar per al·lèrgens',
    filterHint: 'Amaga els plats que portin:', apply: 'Aplicar', clear: 'Treure el filtre', close: 'Tancar', viewPhoto: d => `Veure la foto de ${d}`, hiding: l => `Sense ${l}`,
    ask: 'Pregunta al personal pels seus al·lèrgens', noAllergens: 'Sense al·lèrgens',
    notice: 'Si tens alguna al·lèrgia o intolerància, avisa’ns abans de demanar: t’informem de cada plat.',
    nothingLeft: 'Cap plat compleix el filtre. Pregunta al personal: t’ajudem a triar.'
  },
  en: {
    title: 'Menu', website: 'Visit our website', readIn: l => `Read the menu in ${l}`, sections: 'Menu sections', language: 'Language',
    wines: 'Wines', drinks: 'Drinks', glass: 'Glass', bottle: 'Bottle', allergens: 'Allergens', filterTitle: 'Filter by allergens',
    filterHint: 'Hide dishes that contain:', apply: 'Apply', clear: 'Clear filter', close: 'Close', viewPhoto: d => `View photo of ${d}`, hiding: l => `No ${l}`,
    ask: 'Ask our staff about allergens', noAllergens: 'No allergens',
    notice: 'If you have an allergy or intolerance, please tell us before ordering: we will tell you about every dish.',
    nothingLeft: 'No dish matches the filter. Ask our staff: we will help you choose.'
  },
  fr: {
    title: 'Carte', website: 'Voir le site', readIn: l => `Voir la carte en ${l}`, sections: 'Sections de la carte', language: 'Langue',
    wines: 'Vins', drinks: 'Boissons', glass: 'Verre', bottle: 'Bouteille', allergens: 'Allergènes', filterTitle: 'Filtrer par allergènes',
    filterHint: 'Masquer les plats contenant :', apply: 'Appliquer', clear: 'Retirer le filtre', close: 'Fermer', viewPhoto: d => `Voir la photo de ${d}`, hiding: l => `Sans ${l}`,
    ask: 'Demandez au personnel pour les allergènes', noAllergens: 'Sans allergènes',
    notice: 'En cas d’allergie ou d’intolérance, prévenez-nous avant de commander : nous vous renseignons sur chaque plat.',
    nothingLeft: 'Aucun plat ne correspond au filtre. Demandez au personnel : nous vous aidons à choisir.'
  },
  it: {
    title: 'Menù', website: 'Vai al sito', readIn: l => `Leggi il menù in ${l}`, sections: 'Sezioni del menù', language: 'Lingua',
    wines: 'Vini', drinks: 'Bevande', glass: 'Calice', bottle: 'Bottiglia', allergens: 'Allergeni', filterTitle: 'Filtra per allergeni',
    filterHint: 'Nascondi i piatti che contengono:', apply: 'Applica', clear: 'Togli il filtro', close: 'Chiudi', viewPhoto: d => `Vedi la foto di ${d}`, hiding: l => `Senza ${l}`,
    ask: 'Chiedi al personale per gli allergeni', noAllergens: 'Senza allergeni',
    notice: 'Se hai allergie o intolleranze, avvisaci prima di ordinare: ti informiamo su ogni piatto.',
    nothingLeft: 'Nessun piatto corrisponde al filtro. Chiedi al personale: ti aiutiamo a scegliere.'
  },
  de: {
    title: 'Speisekarte', website: 'Zur Website', readIn: l => `Speisekarte auf ${l}`, sections: 'Bereiche der Karte', language: 'Sprache',
    wines: 'Weine', drinks: 'Getränke', glass: 'Glas', bottle: 'Flasche', allergens: 'Allergene', filterTitle: 'Nach Allergenen filtern',
    filterHint: 'Gerichte ausblenden mit:', apply: 'Anwenden', clear: 'Filter entfernen', close: 'Schließen', viewPhoto: d => `Foto ansehen: ${d}`, hiding: l => `Ohne ${l}`,
    ask: 'Fragen Sie unser Personal nach Allergenen', noAllergens: 'Ohne Allergene',
    notice: 'Bei Allergien oder Unverträglichkeiten sagen Sie uns bitte vor der Bestellung Bescheid: Wir informieren Sie zu jedem Gericht.',
    nothingLeft: 'Kein Gericht passt zum Filter. Fragen Sie unser Personal: Wir helfen Ihnen gern.'
  },
  pt: {
    title: 'Ementa', website: 'Ver o site', readIn: l => `Ver a ementa em ${l}`, sections: 'Secções da ementa', language: 'Idioma',
    wines: 'Vinhos', drinks: 'Bebidas', glass: 'Copo', bottle: 'Garrafa', allergens: 'Alergénios', filterTitle: 'Filtrar por alergénios',
    filterHint: 'Ocultar pratos que contenham:', apply: 'Aplicar', clear: 'Retirar filtro', close: 'Fechar', viewPhoto: d => `Ver a foto de ${d}`, hiding: l => `Sem ${l}`,
    ask: 'Pergunte ao pessoal pelos alergénios', noAllergens: 'Sem alergénios',
    notice: 'Se tem alguma alergia ou intolerância, avise-nos antes de pedir: informamos sobre cada prato.',
    nothingLeft: 'Nenhum prato cumpre o filtro. Pergunte ao pessoal: ajudamos a escolher.'
  }
};

export function menuPageCopy(locale: string): MenuPageCopy {
  return COPY[locale] ?? COPY.es;
}

/** Ruta sin idioma: `/carta` (un espacio o el principal) o `/<espacio>/carta`. */
export function menuPagePath(spaceSlug?: string): string {
  return spaceSlug ? `/${spaceSlug}/carta` : '/carta';
}

/** Nombre de un idioma escrito en ese mismo idioma, con mayúscula: «English», «Català», «Français». */
export function languageName(code: string): string {
  try {
    const name = new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code;
    return name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
  } catch {
    return code;
  }
}

/** Aviso «leer en otro idioma» de cada idioma activo distinto del de la página. */
export function menuLanguageOffers(current: string, locales: { code: string; href: string }[]) {
  return locales
    .filter(l => l.code !== current)
    .map(l => ({ code: l.code, href: l.href, label: menuPageCopy(l.code).readIn(languageName(l.code)) }));
}
