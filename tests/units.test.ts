import { describe, expect, it } from 'vitest';
import { totalArea, TYPOLOGIES } from '../src/lib/floorplan';
import {
  ALL_UNITS,
  FACADE,
  FLOOR_COUNT,
  FLOORS,
  floorBand,
  floorLabel,
  floorSummary,
  floorUnits,
  formatPrice,
  unitPrice,
} from '../src/lib/units';

describe('unidades', () => {
  it('tem dez andares com dois apartamentos cada', () => {
    expect(FLOORS).toHaveLength(FLOOR_COUNT);
    expect(FLOORS[0]).toBe(10);
    expect(ALL_UNITS).toHaveLength(20);
    expect(new Set(ALL_UNITS.map((u) => u.id)).size).toBe(20);
  });

  it('final 01 é o Duo e final 02 é o Trio, com a área da planta', () => {
    const [a, b] = floorUnits(7);
    expect(a.id).toBe('701');
    expect(a.typology.id).toBe('duo');
    expect(a.area).toBe(totalArea(TYPOLOGIES[0]));
    expect(b.id).toBe('702');
    expect(b.typology.id).toBe('trio');
  });

  it('o preço sobe com o andar', () => {
    expect(unitPrice(100, 10)).toBeGreaterThan(unitPrice(100, 1));
    expect(unitPrice(100, 1) % 1000).toBe(0);
    expect(() => unitPrice(100, 0)).toThrow();
  });

  it('recusa andares fora da torre', () => {
    expect(() => floorUnits(0)).toThrow();
    expect(() => floorUnits(11)).toThrow();
    expect(() => floorUnits(2.5)).toThrow();
  });

  it('resume disponibilidade e menor preço do andar', () => {
    const s = floorSummary(1);
    expect(s.available).toBe(0);
    expect(s.from).toBeNull();
    const top = floorSummary(7);
    expect(top.available).toBe(2);
    expect(top.from).toBe(Math.min(...floorUnits(7).map((u) => u.price)));
  });

  it('formata preço e andar em português', () => {
    expect(formatPrice(1234000)).toBe('R$ 1.234.000');
    expect(floorLabel(3)).toBe('3º andar');
  });
});

describe('faixas da fachada', () => {
  it('ficam dentro da foto, empilhadas sem buracos nem sobreposição', () => {
    for (let f = 1; f <= FLOOR_COUNT; f++) {
      const b = floorBand(f);
      expect(b.y).toBeGreaterThan(0);
      expect(b.y + b.h).toBeLessThan(FACADE.height);
      expect(b.h).toBeGreaterThan(80);
      if (f < FLOOR_COUNT) expect(floorBand(f + 1).y + floorBand(f + 1).h).toBeCloseTo(b.y, 5);
    }
  });

  it('o 10º andar fica no alto da foto', () => {
    expect(floorBand(10).y).toBeLessThan(floorBand(1).y);
  });
});
