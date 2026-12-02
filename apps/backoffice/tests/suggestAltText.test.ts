import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { GeminiAltTextSuggester, SuggestAltTextUseCase } from '@/core/media';

const photo = { id: 'p1', mimeType: 'image/webp', r2Key: 'casabella/2026/sala-abc12345.webp', confirmedAt: new Date() };
const video = { id: 'v1', mimeType: 'video/mp4', r2Key: 'casabella/2026/terraza-abc12345.mp4', confirmedAt: new Date() };

function setup(asset: object | null, suggest?: (img: { mimeType: string }, locales: string[]) => Promise<Record<string, string>>) {
  const read: string[] = [];
  const media = { findById: async () => asset };
  const storage = { get: async (key: string) => { read.push(key); return new Uint8Array([1, 2, 3]); } };
  const suggester = suggest ? { suggest } : null;
  return { read, useCase: new SuggestAltTextUseCase(media as never, storage as never, suggester) };
}

describe('SuggestAltTextUseCase', () => {
  it('sin clave de IA no está disponible y lo dice', async () => {
    const { useCase } = setup(photo);
    expect(useCase.available).toBe(false);
    await expect(useCase.execute('p1', ['es'])).rejects.toMatchObject({ code: 'AI_NOT_CONFIGURED' });
  });

  it('devuelve una propuesta por idioma pedido, recortada', async () => {
    const { useCase } = setup(photo, async () => ({ es: ' Paella en la mesa ', ca: 'Paella a taula', en: 'Paella on the table', fr: 'sobra' }));
    await expect(useCase.execute('p1', ['es', 'ca', 'en'])).resolves.toEqual({ es: 'Paella en la mesa', ca: 'Paella a taula', en: 'Paella on the table' });
  });

  it('de un vídeo describe su carátula', async () => {
    let mime = '';
    const { useCase, read } = setup(video, async img => { mime = img.mimeType; return { es: 'Aceitunas en la barra' }; });
    await useCase.execute('v1', ['es']);
    expect(read).toEqual(['casabella/2026/terraza-abc12345.poster.jpg']);
    expect(mime).toBe('image/jpeg');
  });

  it('si la IA falla o no dice nada, error claro', async () => {
    const fails = setup(photo, async () => { throw new Error('timeout'); });
    await expect(fails.useCase.execute('p1', ['es'])).rejects.toMatchObject({ code: 'AI_FAILED' });
    const empty = setup(photo, async () => ({ es: '  ' }));
    await expect(empty.useCase.execute('p1', ['es'])).rejects.toMatchObject({ code: 'AI_FAILED' });
  });

  it('una foto que no existe o sin confirmar no se describe', async () => {
    const { useCase } = setup(null, async () => ({ es: 'x' }));
    await expect(useCase.execute('p1', ['es'])).rejects.toMatchObject({ code: 'MEDIA_NOT_FOUND' });
  });
});

describe('GeminiAltTextSuggester', () => {
  it('manda la foto reducida en JPEG con la clave y lee el JSON por idioma', async () => {
    const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#884422' } }).png().toBuffer();
    let request: { url: string; headers: Record<string, string>; body: { contents: Array<{ parts: Array<{ inlineData?: { mimeType: string; data: string } }> }> } } | null = null;
    const fetchImpl = (async (url: string, init: { headers: Record<string, string>; body: string }) => {
      request = { url, headers: init.headers, body: JSON.parse(init.body) };
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ es: 'Pared marrón.', en: 'Brown wall' }) }] } }] }), { status: 200 });
    }) as unknown as typeof fetch;
    const result = await new GeminiAltTextSuggester('clave-de-prueba', fetchImpl).suggest({ bytes: new Uint8Array(big), mimeType: 'image/png' }, ['es', 'en']);
    expect(result).toEqual({ es: 'Pared marrón', en: 'Brown wall' });
    expect(request!.url).toContain('gemini-2.5-flash:generateContent');
    expect(request!.headers['x-goog-api-key']).toBe('clave-de-prueba');
    const inline = request!.body.contents[0].parts[1].inlineData!;
    expect(inline.mimeType).toBe('image/jpeg');
    const meta = await sharp(Buffer.from(inline.data, 'base64')).metadata();
    expect(Math.max(meta.width!, meta.height!)).toBe(1024);
  });

  it('si Gemini responde con error, lanza', async () => {
    const fetchImpl = (async () => new Response('quota', { status: 429 })) as unknown as typeof fetch;
    const tiny = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } }).png().toBuffer();
    await expect(new GeminiAltTextSuggester('k', fetchImpl).suggest({ bytes: new Uint8Array(tiny), mimeType: 'image/png' }, ['es'])).rejects.toThrow('Gemini 429');
  });
});
