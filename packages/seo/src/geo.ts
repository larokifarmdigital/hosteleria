export interface GeoPoint {
  latitude: number;
  longitude: number;
}

const valid = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

/**
 * Coordenadas de una URL o un embed de Google Maps, si las lleva:
 * `ll=`/`center=`/`q=lat,lng`, `@lat,lng,` o `!3d<lat>!4d<lng>` / `!2d<lng>!3d<lat>`. Una búsqueda por nombre no las trae.
 */
export function geoFromMapUrl(url: string | null | undefined): GeoPoint | null {
  if (!url) return null;
  let text = url;
  try { text = decodeURIComponent(url); } catch { /* deja la URL tal cual */ }
  const pair = (a: string, b: string) => {
    const lat = Number(a), lng = Number(b);
    return valid(lat, lng) ? { latitude: lat, longitude: lng } : null;
  };
  const num = '(-?\\d{1,3}(?:\\.\\d+)?)';
  const patterns: [RegExp, (m: RegExpMatchArray) => GeoPoint | null][] = [
    [new RegExp(`!3d${num}!4d${num}`), m => pair(m[1], m[2])],
    [new RegExp(`!2d${num}!3d${num}`), m => pair(m[2], m[1])],
    [new RegExp(`[?&](?:ll|center|q|query)=${num},\\s*${num}(?:&|$)`), m => pair(m[1], m[2])],
    [new RegExp(`@${num},${num},`), m => pair(m[1], m[2])]
  ];
  for (const [re, toPoint] of patterns) {
    const m = text.match(re);
    const point = m && toPoint(m);
    if (point) return point;
  }
  return null;
}
