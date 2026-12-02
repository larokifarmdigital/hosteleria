import type { APIRoute } from 'astro';
import { isSingleSpace } from '../lib/spaceSeo';
import { t, stripEmphasis } from '@hosteleria/i18n-utils';
import { buildAiSummary } from '@hosteleria/seo';
import { fetchGrupoData, fetchEspacioMenu } from '../lib/queries';
import { spaceTypeLabel } from '../lib/copy';
import { bookingUrlFor } from '../lib/booking';

export const prerender = true;

// Todo el documento va en el idioma principal de la web (un solo idioma, para que la IA no mezcle).
const TXT = {
  es: { group: 'Datos del local', name: 'Nombre', address: 'Dirección', phone: 'Teléfono', web: 'Web', book: 'Reservas', spaces: 'Espacios', hours: 'Horario', menu: 'Carta', drinks: 'Bebidas', wines: 'Vinos', faq: 'Preguntas frecuentes', closed: 'Cerrado', glass: 'copa', bottle: 'botella', footer: 'Generado desde el backoffice con cada publicación.' },
  ca: { group: 'Dades del local', name: 'Nom', address: 'Adreça', phone: 'Telèfon', web: 'Web', book: 'Reserves', spaces: 'Espais', hours: 'Horari', menu: 'Carta', drinks: 'Begudes', wines: 'Vins', faq: 'Preguntes freqüents', closed: 'Tancat', glass: 'copa', bottle: 'ampolla', footer: 'Generat des del backoffice amb cada publicació.' },
  en: { group: 'Venue details', name: 'Name', address: 'Address', phone: 'Phone', web: 'Website', book: 'Bookings', spaces: 'Spaces', hours: 'Opening hours', menu: 'Menu', drinks: 'Drinks', wines: 'Wines', faq: 'FAQ', closed: 'Closed', glass: 'glass', bottle: 'bottle', footer: 'Generated from the back office on every publish.' }
};
const DAY_INDEX: Record<string, number> = { Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6, Su: 0 };
const dayName = (day: string, locale: string) => {
  const date = new Date(Date.UTC(2024, 0, 7 + (DAY_INDEX[day] ?? 0)));
  const name = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(date);
  return name.charAt(0).toUpperCase() + name.slice(1);
};

/**
 * llms.txt multi-espacio (Ocaña). Genera un documento único con: resumen
 * del grupo + un bloque por espacio con su descripción, horarios y carta.
 * https://llmstxt.org
 */
export const GET: APIRoute = async () => {
  const { restaurant, espacios } = await fetchGrupoData();
  const defaultLocale = restaurant.idiomaPorDefecto?.codigo ?? 'ca';
  const dir = restaurant.direccion ?? {};
  const contacto = restaurant.contacto ?? {};
  // Con las redes ocultas en el backoffice, tampoco se mencionan aquí.
  const redes = restaurant.mostrarRedes === false ? {} : restaurant.redes ?? {};
  const url = restaurant.dominio ?? '';

  const nombre = restaurant.nombre;
  const lang = defaultLocale in TXT ? (defaultLocale as keyof typeof TXT) : 'es';
  const tx = TXT[lang];
  const resumen = buildAiSummary(restaurant, defaultLocale, defaultLocale);
  const bookingUrl = bookingUrlFor(restaurant, defaultLocale);

  const espacioBlocks: string[] = [];
  for (const esp of espacios) {
    const slug = esp.slug?.current ?? '';
    const nombreEsp = esp.nombre;
    const manifiesto = t(esp.manifiestoTexto, defaultLocale, defaultLocale);
    const nota = t(esp.heroNota, defaultLocale, defaultLocale);
    const desc = stripEmphasis(manifiesto || nota);

    const horarios = (esp.horariosSemana ?? [])
      .map((d) => {
        const dia = dayName(d.dia, defaultLocale);
        const turnos = (d.turnos ?? []).map((tu) => `${tu.apertura}–${tu.cierre}`).join(', ');
        return `- **${dia}**: ${turnos || tx.closed}`;
      })
      .join('\n');

    const menu = await fetchEspacioMenu(esp._id);
    const dishesBlock = menu.dishCategories
      .map((cat) => {
        const nombreCat = t(cat.nombre, defaultLocale, defaultLocale);
        const items = menu.dishes
          .filter((p) => p.categoria?._id === cat._id)
          .map((p) => {
            const nom = stripEmphasis(t(p.nombre, defaultLocale, defaultLocale));
            const nota = stripEmphasis(t(p.nota, defaultLocale, defaultLocale));
            const precio = p.precio != null ? ` — ${p.precio} €` : '';
            return `- **${nom}**${precio}${nota ? `. ${nota}.` : ''}`;
          })
          .join('\n');
        return items ? `#### ${nombreCat}\n\n${items}` : null;
      })
      .filter(Boolean)
      .join('\n\n');

    const drinksBlock = menu.drinkCategories
      .map((cat) => {
        const nombreCat = t(cat.nombre, defaultLocale, defaultLocale);
        const items = menu.drinks
          .filter((p) => p.categoria?._id === cat._id)
          .map((p) => {
            const nom = stripEmphasis(t(p.nombre, defaultLocale, defaultLocale));
            const precio = p.precio != null ? ` — ${p.precio} €` : '';
            return nom ? `- ${nom}${precio}` : null;
          })
          .filter(Boolean)
          .join('\n');
        return items ? `#### ${nombreCat}\n\n${items}` : null;
      })
      .filter(Boolean)
      .join('\n\n');

    const winesBlock = menu.wineCategories
      .map((cat) => {
        const nombreCat = t(cat.nombre, defaultLocale, defaultLocale);
        const items = menu.wines
          .filter((v) => v.categoria?._id === cat._id)
          .map((v) => {
            const region = v.region ? ` (${v.region})` : '';
            const precio =
              v.precioCopa && v.precioBotella
                ? ` — ${v.precioCopa} €/${tx.glass}, ${v.precioBotella} €/${tx.bottle}`
                : '';
            return `- ${v.nombre}${region}${precio}`;
          })
          .join('\n');
        return items ? `#### ${nombreCat}\n\n${items}` : null;
      })
      .filter(Boolean)
      .join('\n\n');

    const tipo = spaceTypeLabel(esp.tipo, defaultLocale);
    espacioBlocks.push(`## ${nombreEsp}${tipo ? ` (${tipo})` : ''}

${desc ? `> ${desc}\n` : ''}
- **URL**: ${isSingleSpace(espacios) ? url : `${url}/${slug}`}
${horarios ? `\n### ${tx.hours}\n\n${horarios}\n` : ''}${dishesBlock ? `\n### ${tx.menu}\n\n${dishesBlock}\n` : ''}${drinksBlock ? `\n### ${tx.drinks}\n\n${drinksBlock}\n` : ''}${winesBlock ? `\n### ${tx.wines}\n\n${winesBlock}\n` : ''}`);
  }

  const faqBlock = (restaurant.faq ?? [])
    .map((item) => {
      const q = stripEmphasis(t(item.pregunta, defaultLocale, defaultLocale));
      const a = stripEmphasis(t(item.respuesta, defaultLocale, defaultLocale));
      return q && a ? `### ${q}\n\n${a}` : null;
    })
    .filter(Boolean)
    .join('\n\n');

  const body = `# ${nombre}

> ${resumen}

## ${tx.group}

- **${tx.name}**: ${nombre}
- **${tx.address}**: ${[dir.calle, `${dir.codigoPostal ?? ''} ${dir.ciudad ?? ''}`.trim(), dir.barrio ? `(${dir.barrio})` : '', dir.pais].filter(Boolean).join(', ')}
${contacto.telefono ? `- **${tx.phone}**: ${contacto.telefono}\n` : ''}${contacto.email ? `- **Email**: ${contacto.email}\n` : ''}${redes.instagram ? `- **Instagram**: ${redes.instagram}\n` : ''}${url ? `- **${tx.web}**: ${url}\n` : ''}${bookingUrl ? `- **${tx.book}**: ${bookingUrl}\n` : ''}
## ${tx.spaces}

${espacioBlocks.join('\n\n')}

${faqBlock ? `## ${tx.faq}\n\n${faqBlock}\n` : ''}
---

_${tx.footer}_
`;

  return new Response(body, {
    headers: { 'content-type': 'text/markdown; charset=utf-8' }
  });
};
