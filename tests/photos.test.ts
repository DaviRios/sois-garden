import { describe, expect, it } from 'vitest';
import { PHOTOS, PHOTO_WIDTHS, photoPage, photoSrcset, photoUrl } from '../src/lib/photos';

describe('fotos', () => {
  it('todas têm arquivo, página e texto alternativo', () => {
    for (const p of Object.values(PHOTOS)) {
      expect(p.file).toMatch(/^\d+-[0-9a-f]+$/);
      expect(p.page.length).toBeGreaterThan(5);
      expect(p.alt.length).toBeGreaterThan(15);
    }
  });

  it('não repete arquivos', () => {
    const files = Object.values(PHOTOS).map((p) => p.file);
    expect(new Set(files).size).toBe(files.length);
  });

  it('monta a URL da CDN com largura e formato automático', () => {
    const url = photoUrl(PHOTOS.facade, 960);
    expect(url).toContain('https://images.unsplash.com/photo-1782846027810-9129a9894463?');
    expect(url).toContain('w=960');
    expect(url).toContain('auto=format');
  });

  it('recusa largura inválida', () => {
    expect(() => photoUrl(PHOTOS.facade, 0)).toThrow();
    expect(() => photoUrl(PHOTOS.facade, Number.NaN)).toThrow();
  });

  it('gera srcset com todas as larguras', () => {
    const set = photoSrcset(PHOTOS.view);
    expect(set.split(', ')).toHaveLength(PHOTO_WIDTHS.length);
    expect(set).toMatch(/ 2000w$/);
  });

  it('aponta o crédito para a página da foto', () => {
    expect(photoPage(PHOTOS.living)).toBe('https://unsplash.com/photos/7pvC_d2iXSE');
  });
});
