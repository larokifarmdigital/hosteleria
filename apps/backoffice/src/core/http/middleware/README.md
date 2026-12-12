# middleware/

Middlewares HTTP transversales (se usan por varias rutas, no son específicos
de un recurso). Están separados aquí para que no vivan en `src/auth/` ni
en ninguna carpeta de recurso.

> ⚠️ No confundir con `src/auth/middleware.ts` que contiene `requireAuth`,
> `requireAdmin`, `requireRestaurant` — esos son específicos de la auth y
> viven ahí porque dependen del Lucia session.

## Archivos

| Archivo | Qué hace | Dónde se usa |
|---|---|---|
| `cache.ts` | `cacheHeaders({ maxAge, swr, scope })` → Cache-Control + ETag + 304 (`scope: 'public'` solo sin sesión; `maxAge: 0` = revalidar siempre). `noCache` → fuerza no cachear | `languages/route.ts`, `restaurants/route.ts` (list + detail), `auth/route.ts` (session endpoints), `publicRoutes.ts` |
| `rate-limit.ts` | Factory `rateLimit({ bucket, limit, windowSeconds, keyFn?, store? })` + `cleanupStaleRateLimits()`. `store: 'memory'` cuenta en la instancia sin tocar Neon | `app.ts` global (100/min, en memoria), `auth/route.ts` (login 5/h, forgot 3/h, en la BD) |
| `rebuildSite.ts` | Tras una escritura que se ve en la web, avisa al proveedor para regenerar la landing; el aviso sale después de responder (`defer`, que en Next es `after()`) | `app.ts` global, `restaurantsRoutes.ts` |
| `withContainer.ts` | Pone en el contexto el contenedor de casos de uso (uno por proceso) | `app.ts` global |

## Patterns

### Cache
```ts
import { cacheHeaders } from '../middleware/cache.js';
app.get('/', cacheHeaders({ maxAge: 30, swr: 120 }), async (c) => { ... });
```

### Rate limit per-endpoint
```ts
import { rateLimit } from '../middleware/rate-limit.js';
const limiter = rateLimit({ bucket: 'auth-login', limit: 5, windowSeconds: 3600 });
app.post('/login', limiter, async (c) => { ... });
```

### Keys compuestas (ej. IP + email)
Pasá `keyFn` a `rateLimit`:
```ts
rateLimit({
  bucket: 'auth-login',
  limit: 5,
  windowSeconds: 3600,
  keyFn: async (c) => `${ip}:${email}`
});
```
