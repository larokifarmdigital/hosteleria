import { createFaviconIcoRoute } from '@hosteleria/seo/brandIcons';
import { fetchRestaurantData } from '../lib/queries';
import { img } from '../lib/content';

export const prerender = true;
export const { GET } = createFaviconIcoRoute({ fetchRestaurantData, img });
