import { describe, expect, it } from 'vitest';
import { PublishSiteUseCase } from '@/core/site';

function setup(over: { restaurant?: Record<string, unknown>; spaces?: Record<string, unknown>[]; tasks?: unknown[] } = {}) {
  const calls: string[] = [];
  const restaurant = { id: 'r1', slug: 'pruebas', state: 'draft', publishedSnapshot: { name: 'x' }, ...over.restaurant };
  const spaces = over.spaces ?? [
    { id: 's1', name: 'Comedor', state: 'draft', publishedSnapshot: {} },
    { id: 's2', name: 'Terraza', state: 'published', publishedSnapshot: {} }
  ];
  const useCase = new PublishSiteUseCase(
    { findBySlug: async () => restaurant } as never,
    { listByRestaurantId: async () => spaces } as never,
    { execute: async (slug: string) => { calls.push(`restaurant:${slug}`); return { id: 'r1' }; } },
    { execute: async (_r: string, id: string) => { calls.push(`space:${id}`); return {} as never; } },
    { execute: async () => (over.tasks ?? []) as never }
  );
  return { useCase, calls };
}

describe('PublishSiteUseCase', () => {
  it('publica los espacios con cambios y después la ficha', async () => {
    const { useCase, calls } = setup();
    const result = await useCase.execute('pruebas', 'u1');
    expect(calls).toEqual(['space:s1', 'restaurant:pruebas']);
    expect(result).toEqual({ restaurant: true, spaces: [{ id: 's1', name: 'Comedor' }], untranslated: [] });
  });

  it('incluye lo que nunca se publicó y deja fuera lo que está al día', async () => {
    const { useCase, calls } = setup({ restaurant: { state: 'published' }, spaces: [{ id: 'nuevo', name: 'Barra', state: 'published', publishedSnapshot: null }] });
    const result = await useCase.execute('pruebas', 'u1');
    expect(calls).toEqual(['space:nuevo']);
    expect(result.restaurant).toBe(false);
  });

  it('sin nada pendiente no publica nada', async () => {
    const { useCase, calls } = setup({ restaurant: { state: 'published' }, spaces: [] });
    expect(await useCase.execute('pruebas', 'u1')).toEqual({ restaurant: false, spaces: [], untranslated: [] });
    expect(calls).toEqual([]);
  });

  it('no publica nada si falta un dato que la web necesita', async () => {
    const { useCase, calls } = setup({ tasks: [{ type: 'required', target: { kind: 'restaurant' }, items: [{ label: 'Teléfono o WhatsApp', field: 'contact.phone' }] }] });
    await expect(useCase.execute('pruebas', 'u1')).rejects.toMatchObject({ code: 'PUBLISH_REQUIREMENTS_MISSING', details: [{ field: 'contact.phone' }] });
    expect(calls).toEqual([]);
  });

  it('con cualquier texto sin traducir o foto sin describir no publica nada, también si ya estaba publicada, y dice dónde', async () => {
    const { useCase, calls } = setup({
      tasks: [
        { type: 'translations', target: { kind: 'space', spaceId: 's1', spaceName: 'Comedor' }, count: 1, locales: ['en'], examples: ['Título de la portada'] },
        { type: 'translations', target: { kind: 'menu', menu: 'drinks', spaceId: 's1', spaceName: 'Comedor' }, count: 2, locales: ['en'], examples: ['Caña'] },
        { type: 'translations', target: { kind: 'legal', legalType: 'privacy' }, count: 1, locales: ['en'], examples: ['Contenido'] },
        { type: 'image_descriptions', target: { kind: 'media' }, count: 2, locales: ['en'] },
        { type: 'no_schedule', target: { kind: 'space', spaceId: 's1', spaceName: 'Comedor' } }
      ]
    });
    await expect(useCase.execute('pruebas', 'u1')).rejects.toMatchObject({
      code: 'TRANSLATIONS_INCOMPLETE',
      fields: ['Comedor · Título de la portada', 'Comedor · bebidas', 'Política de privacidad', 'Descripción de 2 fotos']
    });
    expect(calls).toEqual([]);
  });

  it('un espacio cerrado toda la semana solo avisa: no frena', async () => {
    const { useCase, calls } = setup({ tasks: [{ type: 'no_schedule', target: { kind: 'space', spaceId: 's1', spaceName: 'Comedor' } }] });
    await useCase.execute('pruebas', 'u1');
    expect(calls).toEqual(['space:s1', 'restaurant:pruebas']);
  });
});
