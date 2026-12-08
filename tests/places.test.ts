import { describe, expect, it } from 'vitest';
import {
  CATEGORIES,
  PLACES,
  SITE,
  filterPlaces,
  formatDistance,
  nearestByCategory,
  placesByDistance,
  straightDistance,
  walkingDistance,
  walkingMinutes,
} from '../src/lib/places';

describe('dados do bairro', () => {
  it('tem todas as categorias pedidas', () => {
    const present = new Set(PLACES.map((p) => p.category));
    for (const cat of ['mercado', 'farmacia', 'hospital', 'conveniencia', 'shopping', 'parque'] as const) {
      expect(present.has(cat)).toBe(true);
    }
  });

  it('tem ids únicos e categorias conhecidas', () => {
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    for (const p of PLACES) expect(CATEGORIES[p.category]).toBeDefined();
  });

  it('mantém todos os pontos dentro do mapa', () => {
    for (const p of PLACES) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(1000);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(640);
    }
  });
});

describe('distâncias', () => {
  it('calcula a distância em linha reta com a escala do mapa', () => {
    expect(straightDistance({ x: 0, y: 0 }, { x: 30, y: 40 })).toBe(125);
  });

  it('a distância a pé é maior que a linha reta', () => {
    for (const p of PLACES) expect(walkingDistance(p)).toBeGreaterThan(straightDistance(SITE, p));
  });

  it('calcula minutos de caminhada com mínimo de 1', () => {
    expect(walkingMinutes(0)).toBe(1);
    expect(walkingMinutes(80)).toBe(1);
    expect(walkingMinutes(81)).toBe(2);
    expect(walkingMinutes(800)).toBe(10);
  });

  it('formata metros e quilômetros em português', () => {
    expect(formatDistance(347)).toBe('350 m');
    expect(formatDistance(1234)).toBe('1,2 km');
  });
});

describe('listas', () => {
  it('ordena do mais próximo para o mais distante', () => {
    const list = placesByDistance();
    for (let i = 1; i < list.length; i++) expect(list[i].meters).toBeGreaterThanOrEqual(list[i - 1].meters);
  });

  it('filtra por categoria', () => {
    expect(filterPlaces(PLACES, 'parque').every((p) => p.category === 'parque')).toBe(true);
    expect(filterPlaces(PLACES, 'todos')).toHaveLength(PLACES.length);
  });

  it('acha o mais próximo de cada categoria', () => {
    const nearest = nearestByCategory();
    expect(nearest.parque?.id).toBe('parque-magnolias');
    expect(nearest.hospital?.id).toBe('hospital-vale-sereno');
  });
});
