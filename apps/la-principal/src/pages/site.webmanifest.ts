import { createManifestGET } from '@hosteleria/seo';
import { fetchRestaurantData } from '../lib/queries';
import { img } from '../lib/content';
import { accentColor } from '../lib/theme';

export const prerender = true;
export const GET = createManifestGET({ fetchRestaurantData, img, themeColor: accentColor, backgroundColor: '#f8f3e4', generatedIcons: true });
