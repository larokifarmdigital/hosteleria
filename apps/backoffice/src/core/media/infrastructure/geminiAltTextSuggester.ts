import sharp from 'sharp';
import type { AltTextImage, AltTextSuggester } from '../domain/services/altTextSuggester';

const MODEL = 'gemini-2.5-flash';
const MAX_SIDE = 1024;

const LANGUAGE_NAMES: Record<string, string> = {
  es: 'español', ca: 'catalán', en: 'inglés', fr: 'francés', it: 'italiano', de: 'alemán', pt: 'portugués'
};

function prompt(locales: string[]): string {
  const languages = locales.map(code => `"${code}" (${LANGUAGE_NAMES[code] ?? code})`).join(', ');
  return [
    'Eres quien escribe el texto alternativo de las fotos de la web de un restaurante.',
    'Describe la foto para alguien que no puede verla: qué se ve, de forma breve y concreta.',
    'Reglas: máximo 110 caracteres por idioma (mejor menos); sin empezar por «Imagen de», «Foto de» ni similares;',
    'no inventes nombres de platos, marcas, personas ni lugares que no se lean en la foto; sin comillas ni punto final.',
    `Devuelve un objeto JSON con una clave por idioma: ${languages}. Cada valor, la descripción en ese idioma.`
  ].join('\n');
}

export class GeminiAltTextSuggester implements AltTextSuggester {
  constructor(private readonly apiKey: string, private readonly fetchImpl: typeof fetch = fetch) {}

  async suggest(image: AltTextImage, locales: string[]): Promise<Record<string, string>> {
    // Basta con 1024 px para describirla; se manda menos y responde antes.
    const jpeg = await sharp(image.bytes, { failOn: 'none' })
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();

    const res = await this.fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt(locales) }, { inlineData: { mimeType: 'image/jpeg', data: jpeg.toString('base64') } }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: Object.fromEntries(locales.map(code => [code, { type: 'STRING' }])),
            required: locales
          }
        }
      })
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);

    const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini no devolvió texto');
    const parsed = JSON.parse(text) as Record<string, unknown>;
    return Object.fromEntries(
      locales.map(code => [code, typeof parsed[code] === 'string' ? (parsed[code] as string).replace(/[.\s]+$/, '').slice(0, 160) : ''])
    );
  }
}
