import { describe, expect, it } from 'vitest';
import { signPreviewToken, verifyPreviewToken } from '@/core/site/application/previewToken';

const SECRET = 'x'.repeat(40);
const soon = () => new Date(Date.now() + 3600_000);

describe('enlace de vista previa', () => {
  it('vale para su restaurante antes de caducar', () => {
    expect(verifyPreviewToken(signPreviewToken('casabella', soon(), SECRET), 'casabella', SECRET)).toBe(true);
  });

  it('no vale para otro restaurante', () => {
    expect(verifyPreviewToken(signPreviewToken('casabella', soon(), SECRET), 'ocana', SECRET)).toBe(false);
  });

  it('no vale caducado', () => {
    expect(verifyPreviewToken(signPreviewToken('casabella', new Date(Date.now() - 1000), SECRET), 'casabella', SECRET)).toBe(false);
  });

  it('no vale con otro secreto ni retocado', () => {
    const token = signPreviewToken('casabella', soon(), SECRET);
    expect(verifyPreviewToken(token, 'casabella', 'y'.repeat(40))).toBe(false);
    const forged = Buffer.from(`casabella.${Math.floor(Date.now() / 1000) + 999999}`).toString('base64url') + '.' + token.split('.')[1];
    expect(verifyPreviewToken(forged, 'casabella', SECRET)).toBe(false);
    expect(verifyPreviewToken(undefined, 'casabella', SECRET)).toBe(false);
    expect(verifyPreviewToken('basura', 'casabella', SECRET)).toBe(false);
  });

  it('admite slugs con puntos', () => {
    expect(verifyPreviewToken(signPreviewToken('la.principal', soon(), SECRET), 'la.principal', SECRET)).toBe(true);
  });
});
