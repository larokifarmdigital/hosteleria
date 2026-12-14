import type { DailyMenu, DailyMenuContent } from '../models/dailyMenu';

export interface DailyMenuRepository {
  findBySpaceId(spaceId: string): Promise<DailyMenu | null>;
  /** Los de varios espacios en una sola consulta. */
  listBySpaceIds(spaceIds: string[]): Promise<DailyMenu[]>;
  save(restaurantId: string, spaceId: string, content: DailyMenuContent, actorId: string): Promise<DailyMenu>;
}
