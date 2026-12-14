import type { PublishedSite } from '../models/publishedSite';

/**
 * Lo que una web lee al compilar, guardado fuera de la BD (R2). Se escribe cada vez que cambia
 * lo que la web enseña (publicar, la agenda, el cron de la noche): así compilar una web no
 * despierta Neon. Si falta, la lectura pública lo calcula de la BD y lo guarda.
 */
export interface PublishedSiteFiles {
  read(slug: string): Promise<PublishedSite | null>;
  write(slug: string, site: PublishedSite): Promise<void>;
  remove(slug: string): Promise<void>;
}
