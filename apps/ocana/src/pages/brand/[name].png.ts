import { createBrandIconRoute } from '@hosteleria/seo/brandIcons';
import { fetchRestaurantData } from '../../lib/queries';
import { img } from '../../lib/content';

export const prerender = true;
export const { getStaticPaths, GET } = createBrandIconRoute({ fetchRestaurantData, img });
