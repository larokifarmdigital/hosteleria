import { posterKeyOf, type MediaAsset } from '@/core/media';
import type { Restaurant } from '@/core/restaurants';

export function mediaToDto(m: MediaAsset, r2PublicUrl: string, restaurant: Restaurant | null) {
  const base = r2PublicUrl.replace(/\/$/, '');
  const poster = posterKeyOf(m);
  return {
    id: m.id,
    name: m.name,
    r2Key: m.r2Key,
    publicUrl: `${base}/${m.r2Key}`,
    posterUrl: poster ? `${base}/${poster}` : null,
    mimeType: m.mimeType,
    sizeKb: m.sizeKb,
    width: m.width,
    height: m.height,
    usage: m.usage,
    hasAltText: m.hasAltText,
    altText: m.altText,
    restaurantSlug: restaurant?.slug ?? null,
    restaurantName: restaurant?.name ?? null,
    uploadedBy: m.uploadedBy,
    createdAt: m.createdAt.toISOString()
  };
}
