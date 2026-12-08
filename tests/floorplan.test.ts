import { describe, expect, it } from 'vitest';
import { TYPOLOGIES, formatArea, roomArea, roomsOverlap, totalArea } from '../src/lib/floorplan';

describe('plantas', () => {
  for (const t of TYPOLOGIES) {
    describe(t.name, () => {
      it('os cômodos cobrem toda a planta', () => {
        expect(totalArea(t)).toBeCloseTo(t.width * t.depth, 2);
      });

      it('nenhum cômodo se sobrepõe a outro', () => {
        for (let i = 0; i < t.rooms.length; i++) {
          for (let j = i + 1; j < t.rooms.length; j++) {
            expect(roomsOverlap(t.rooms[i], t.rooms[j]), `${t.rooms[i].id} x ${t.rooms[j].id}`).toBe(false);
          }
        }
      });

      it('todos os cômodos ficam dentro do contorno', () => {
        for (const r of t.rooms) {
          expect(r.x + r.w).toBeLessThanOrEqual(t.width + 1e-9);
          expect(r.y + r.h).toBeLessThanOrEqual(t.depth + 1e-9);
        }
      });

      it('tem ids de cômodo únicos', () => {
        expect(new Set(t.rooms.map((r) => r.id)).size).toBe(t.rooms.length);
      });
    });
  }
});

describe('áreas', () => {
  it('calcula a área do cômodo', () => {
    expect(roomArea({ id: 'a', name: 'A', x: 0, y: 0, w: 2.5, h: 3, kind: 'social', note: '' })).toBe(7.5);
  });

  it('formata em pt-BR', () => {
    expect(formatArea(18.5)).toBe('18,5 m²');
    expect(formatArea(96)).toBe('96 m²');
  });

  it('detecta sobreposição, mas não cômodos vizinhos', () => {
    const a = { id: 'a', name: 'A', x: 0, y: 0, w: 2, h: 2, kind: 'social' as const, note: '' };
    expect(roomsOverlap(a, { ...a, id: 'b', x: 2 })).toBe(false);
    expect(roomsOverlap(a, { ...a, id: 'c', x: 1 })).toBe(true);
  });
});
