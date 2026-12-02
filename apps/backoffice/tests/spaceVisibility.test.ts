import { describe, it, expect } from 'vitest';
import { PatchSpaceUseCase } from '@/core/spaces';

function setup(spaces: { id: string; isDefault: boolean; visible: boolean }[]) {
  const saved: Record<string, unknown>[] = [];
  const full = (s: (typeof spaces)[number]) => ({
    ...s, restaurantId: 'r1', slug: s.id, name: s.id, type: 'restaurant', order: 0, state: 'draft', coverGradient: '', descriptor: '',
    hero: {}, manifesto: {}, gallery: [], scheduleTexts: {}, address: {}, mapUrl: null, bookingContact: {}, schedule: [], publishedSnapshot: null
  });
  const repo = {
    findById: async (id: string) => { const s = spaces.find(x => x.id === id); return s ? full(s) : null; },
    listByRestaurantId: async () => spaces.map(full),
    update: async (_id: string, patch: Record<string, unknown>) => { saved.push(patch); },
    clearDefaultsExcept: async () => undefined
  };
  return { saved, useCase: new PatchSpaceUseCase(repo as never, {} as never) };
}

describe('ocultar un espacio', () => {
  it('se puede ocultar uno que no es el principal', async () => {
    const { useCase, saved } = setup([{ id: 'a', isDefault: true, visible: true }, { id: 'b', isDefault: false, visible: true }]);
    await useCase.execute('r1', 'b', { visible: false }, 'u');
    expect(saved).toEqual([{ visible: false }]);
  });

  it('el principal no se puede ocultar, ni hacer principal uno oculto', async () => {
    const { useCase, saved } = setup([{ id: 'a', isDefault: true, visible: true }, { id: 'b', isDefault: false, visible: false }]);
    await expect(useCase.execute('r1', 'a', { visible: false }, 'u')).rejects.toMatchObject({ code: 'DEFAULT_SPACE_HIDDEN' });
    await expect(useCase.execute('r1', 'b', { isDefault: true }, 'u')).rejects.toMatchObject({ code: 'DEFAULT_SPACE_HIDDEN' });
    expect(saved).toEqual([]);
  });
});
