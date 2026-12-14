# Hosteleria

Monorepo de webs para un grupo de restauración. Cada local es una **app Astro independiente** con su propio dominio (SEO y posicionamiento local por separado), y todas leen su contenido de un **backoffice propio**.

## Stack

- pnpm workspaces + Turborepo; Node >= 20; TypeScript.
- Webs: Astro 5 (estáticas) + Tailwind CSS 4 (tokens con `@theme` en `src/styles/global.css` de cada app).
- Backoffice (`apps/backoffice`): Next 15 con el api dentro (Hono en `/api`, Drizzle + Neon, Lucia). Fotos en Cloudflare R2.
- Despliegue: Vercel, un proyecto por web y otro para el backoffice. Publicar en el backoffice reconstruye solo la web de ese local.

## Estructura

```
apps/
  backoffice/      editor + api (detalles en su ARCHITECTURE.md y DEPLOY.md)
  casabella/ guixot/ la-principal/ ocana/ pubilla/ roure/   una web por local
packages/
  content-client/  lectura del api público y tipos del contenido
  i18n-utils/      t(), textos por idioma, formato *destacar* / **negrita**
  seo/             JSON-LD, llms.txt, iconos de marca, imagen para redes
  ui/              componentes Astro compartidos
  utils/ booking-form/ tailwind-config/
```

Cada web lee en el build `GET <backoffice>/api/public/restaurants/:slug` con `CONTENT_API_URL` y `RESTAURANT_SLUG`. Esa lectura sale de un archivo en R2 (`_sites/<slug>.json`) para no despertar la BD: lo que cambie lo que muestra una web debe marcar `rebuild` en la ruta del api (refresca el archivo). Un único cron nocturno (`/api/cron/nightly`).

## Comandos

```bash
pnpm install
pnpm dev                     # todas las apps (turbo)
pnpm --filter <app> dev      # una sola
pnpm --filter <app> build
pnpm check                   # astro check en cada web
```

## Convenciones

- Identificadores en inglés. Se quedan en español a propósito los campos de contenido de las webs (`heroTitulo`…), las URLs (`/legal/aviso-legal`) y los textos visibles.
- Iconos: un archivo `.svg` por icono en `src/assets/icons/`, importado uno a uno. Nada de `<svg>` a mano en los componentes.
- Si un local se aparta de lo compartido, crea su propio componente en `apps/<local>/src/components/` en vez de forzar `packages/ui`.
- Cada web pinta todo lo que se puede editar en el backoffice, y no deja huecos si un campo está vacío.
- Carta en mesa (`/carta`, tarjetas NFC): `packages/ui` `TableMenu` + `MenuRoute.astro` por web. Todo `<img>` responsive lleva `style={ph(...)}` (marcador borroso) y las fotos de plato pasan por `DishViewer`/`ZoomPhoto`. Menú del día por espacio: pestaña de «Carta» en el backoffice, se publica con «Publicar cambios».

## Iconos de la web (favicon)

- Salen del «Icono de la web» del backoffice. `@hosteleria/seo/brandIcons` los redimensiona al compilar (`/brand/icon-<n>.png`, ruta `src/pages/brand/[name].png.ts`), y `createFaviconIcoRoute` sirve `/favicon.ico` (32 + 48 px) desde `src/pages/favicon.ico.ts`.
- Declara siempre el de 48 px: Google no acepta en sus resultados iconos menores de 48 px (ni que no sean múltiplos de 48) y busca otro en el dominio. Así salía una «P» de plantilla (`public/favicon.svg`, borrado en 2026-12). Una web nueva no debe llevar un favicon de plantilla.

## Trabajo

- La única base de datos es la de producción. Las pruebas se hacen sobre el restaurante `pruebas` y se deja como estaba.
- Nada de push ni despliegues sin que lo pida el responsable del proyecto.
- Claude no ejecuta pruebas e2e ni auditorías de accesibilidad: las lanza el responsable (gastan cuota de Neon). Se verifica solo con vitest, tsc y `astro check`.
- Las notas de trabajo detalladas son privadas y están en `.claude/` (ignorada por git).
- Compilar las webs una a una: seguidas, R2 da 429 y el build pierde el CSS.
