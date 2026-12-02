import { type RestaurantRepository, type PatchRestaurantUseCase, RestaurantNotFoundError } from '@/core/restaurants';
import type { SpaceRepository, PatchSpaceUseCase } from '@/core/spaces';
import { TranslationsIncompleteError } from '@/core/shared';
import { PublishRequirementsMissingError } from '../domain/models/publishRequirements';
import type { PendingTask } from '../domain/models/pendingTasks';

export interface PublishSiteResult {
  /** `true` si la ficha tenía algo que publicar y se publicó. */
  restaurant: boolean;
  spaces: { id: string; name: string }[];
  /** Siempre vacío; se conserva por compatibilidad con clientes del api. */
  untranslated: string[];
}

const LEGAL_NAMES: Record<string, string> = { 'legal-notice': 'Aviso legal', privacy: 'Política de privacidad', cookies: 'Política de cookies' };
const MENU_NAMES = { dishes: 'carta', drinks: 'bebidas', wines: 'vinos' } as const;

function untranslatedLabels(tasks: PendingTask[]): string[] {
  return tasks.flatMap(t => {
    if (t.type === 'image_descriptions') return [`Descripción de ${t.count === 1 ? '1 foto' : `${t.count} fotos`}`];
    if (t.type !== 'translations') return [];
    const target = t.target;
    if (target.kind === 'space') return t.examples.map(e => `${target.spaceName} · ${e}`);
    if (target.kind === 'menu') return [`${target.spaceName} · ${MENU_NAMES[target.menu]}`];
    if (target.kind === 'legal') return [LEGAL_NAMES[target.legalType] ?? target.legalType];
    return t.examples;
  });
}

/** Espacios primero y la ficha después: si la ficha nunca se publicó, la web no enseña nada hasta el final. Si falta algo obligatorio, no publica nada. */
export class PublishSiteUseCase {
  constructor(
    private readonly restaurants: RestaurantRepository,
    private readonly spaces: SpaceRepository,
    private readonly patchRestaurant: Pick<PatchRestaurantUseCase, 'execute'>,
    private readonly patchSpace: Pick<PatchSpaceUseCase, 'execute'>,
    private readonly pendingTasks: { execute(slug: string): Promise<PendingTask[]> }
  ) {}

  async execute(slug: string, actorId: string): Promise<PublishSiteResult> {
    const r = await this.restaurants.findBySlug(slug);
    if (!r) throw new RestaurantNotFoundError(slug);

    const tasks = await this.pendingTasks.execute(slug);
    const required = tasks.flatMap(t => (t.type === 'required' ? t.items : []));
    if (required.length > 0) throw new PublishRequirementsMissingError(required);
    const untranslated = untranslatedLabels(tasks);
    if (untranslated.length > 0) throw new TranslationsIncompleteError(untranslated);

    const restaurantPending = r.state !== 'published' || !r.publishedSnapshot;
    // Los ocultos no salen en la web: su contenido se publicará cuando se vuelvan a mostrar.
    const spaces = (await this.spaces.listByRestaurantId(r.id)).filter(s => s.visible !== false && (s.state !== 'published' || !s.publishedSnapshot));
    for (const s of spaces) await this.patchSpace.execute(r.id, s.id, { state: 'published' }, actorId);
    if (restaurantPending) await this.patchRestaurant.execute(slug, { state: 'published' }, actorId);

    return { restaurant: restaurantPending, spaces: spaces.map(s => ({ id: s.id, name: s.name })), untranslated: [] };
  }
}
