import { createManifestGET } from '@hosteleria/seo';
import { fetchRestaurantData } from '../lib/queries';
import { img } from '../lib/content';
import { accentColor } from '../lib/theme';

export const prerender = true;
export const GET = createManifestGET({ fetchRestaurantData, img, themeColor: accentColor, backgroundColor: '#f6f0e4', generatedIcons: true });
