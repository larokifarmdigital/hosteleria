import { brandIconPath, brandIconSource } from '@hosteleria/seo/brandIcons';
import type { Restaurant } from './queries';
import { img } from './content';

// Sin «Icono de la web» en el backoffice, cae a /public y al logo propio.
export function brandIcons(restaurant: Restaurant): { favicon?: string; appleTouch?: string; logo?: string } {
  if (!img.url(brandIconSource(restaurant))) return {};
  return { favicon: brandIconPath('icon-32'), appleTouch: brandIconPath('icon-180'), logo: brandIconPath('icon-96') };
}
