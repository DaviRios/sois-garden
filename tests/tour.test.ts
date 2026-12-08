import { describe, expect, it } from 'vitest';
import {
  BODY_RADIUS,
  FURNITURE,
  SPOTS,
  WALLS,
  ZONES,
  collides,
  distanceToRect,
  distanceToWall,
  headingVector,
  onFloor,
  resolveMove,
  spotArea,
  spotAt,
  zoneAt,
} from '../src/lib/tour';

describe('geometria', () => {
  it('mede a distância até uma parede', () => {
    const w = { x1: 0, z1: 0, x2: 4, z2: 0, kind: 'wall' as const };
    expect(distanceToWall({ x: 2, z: 1 }, w)).toBeCloseTo(1);
    expect(distanceToWall({ x: 5, z: 0 }, w)).toBeCloseTo(1);
    expect(distanceToWall({ x: -3, z: 4 }, w)).toBeCloseTo(5);
  });

  it('mede a distância até um retângulo', () => {
    const r = { x: 0, z: 0, w: 2, d: 1 };
    expect(distanceToRect({ x: 1, z: 0.5 }, r)).toBe(0);
    expect(distanceToRect({ x: 3, z: 0.5 }, r)).toBeCloseTo(1);
    expect(distanceToRect({ x: 5, z: 5 }, r)).toBeCloseTo(5);
  });

  it('converte direção em vetor (0 = norte, 90 = leste)', () => {
    expect(headingVector(0).z).toBeCloseTo(-1);
    expect(headingVector(90).x).toBeCloseTo(1);
    expect(headingVector(180).z).toBeCloseTo(1);
  });
});

describe('planta do passeio', () => {
  it('todos os pontos de parada estão livres e sobre o piso', () => {
    for (const s of SPOTS) {
      expect(collides(s), s.id).toBe(false);
      expect(onFloor(s), s.id).toBe(true);
    }
  });

  it('identifica a zona de cada ponto de parada', () => {
    const zones = Object.fromEntries(SPOTS.map((s) => [s.id, zoneAt(s)?.id]));
    expect(zones).toMatchObject({ sala: 'estar', varanda: 'varanda', suite: 'suite', banho: 'banho' });
  });

  it('todos os móveis ficam dentro do apartamento', () => {
    for (const it of FURNITURE) {
      expect(onFloor({ x: it.x + it.w / 2, z: it.z + it.d / 2 }), it.id).toBe(true);
    }
  });

  it('tem ids de móveis únicos', () => {
    expect(new Set(FURNITURE.map((f) => f.id)).size).toBe(FURNITURE.length);
  });

  it('dá para andar da sala até todos os cômodos', () => {
    // Busca em largura numa grade de 10 cm a partir da sala.
    const step = 0.1;
    const start = SPOTS.find((s) => s.id === 'sala')!;
    const key = (x: number, z: number) => `${Math.round((x - start.x) / step)},${Math.round((z - start.z) / step)}`;
    const seen = new Set([key(start.x, start.z)]);
    const visited = [{ x: start.x, z: start.z }];
    const queue = [{ x: start.x, z: start.z }];
    while (queue.length) {
      const p = queue.shift()!;
      for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        const n = { x: p.x + dx, z: p.z + dz };
        const k = key(n.x, n.z);
        if (seen.has(k) || !onFloor(n) || collides(n)) continue;
        seen.add(k);
        visited.push(n);
        queue.push(n);
      }
    }
    for (const s of SPOTS) {
      const near = visited.some((v) => Math.hypot(v.x - s.x, v.z - s.z) < 0.12);
      expect(near, s.id).toBe(true);
    }
  });
});

describe('resolveMove', () => {
  it('anda livremente quando não há obstáculo', () => {
    const to = resolveMove({ x: 3, z: 3.2 }, { x: 3, z: 3.0 });
    expect(to.z).toBeCloseTo(3.0);
  });

  it('não atravessa a parede da suíte', () => {
    const to = resolveMove({ x: 5.5, z: 6.9 }, { x: 6.8, z: 6.9 });
    expect(to.x).toBeLessThan(6 - BODY_RADIUS + 0.01);
  });

  it('passa pela porta da suíte', () => {
    const to = resolveMove({ x: 5.5, z: 3.5 }, { x: 6.6, z: 3.5 });
    expect(to.x).toBeCloseTo(6.6);
  });

  it('não sai pelo guarda-corpo da varanda', () => {
    const to = resolveMove({ x: 2.5, z: 1 }, { x: 2.5, z: -2 });
    expect(to.z).toBeGreaterThanOrEqual(BODY_RADIUS - 0.01);
  });

  it('desliza ao longo da parede quando anda em diagonal contra ela', () => {
    const to = resolveMove({ x: 0.5, z: 5 }, { x: -0.5, z: 4.6 }, WALLS, BODY_RADIUS, []);
    expect(to.x).toBeGreaterThanOrEqual(BODY_RADIUS - 0.01);
    expect(to.z).toBeLessThan(5);
  });

  it('não atravessa o sofá', () => {
    const to = resolveMove({ x: 4.5, z: 7.1 }, { x: 4.5, z: 4.9 });
    expect(to.z).toBeGreaterThan(6.6 - 0.01);
  });

  it('as zonas cobrem o apartamento', () => {
    const area = ZONES.filter((z) => z.id !== 'banho').reduce((a, z) => a + z.w * z.d, 0);
    expect(area).toBe(6 * 2 + 6 * 6 + 4 * 6);
  });
});

describe('ambientes da planta 3D', () => {
  it('o centro de cada ambiente pertence a ele', () => {
    for (const s of SPOTS) expect(spotAt({ x: s.room.x + s.room.w / 2, z: s.room.z + s.room.d / 2 })?.id).toBe(s.id);
  });

  it('acha o ambiente de um clique no piso', () => {
    expect(spotAt({ x: 1, z: 1 })?.id).toBe('varanda');
    expect(spotAt({ x: 9, z: 7 })?.id).toBe('banho');
    expect(spotAt({ x: 7, z: 7 })?.id).toBe('suite');
    expect(spotAt({ x: 20, z: 20 })).toBeUndefined();
  });

  it('as áreas somam o apartamento inteiro', () => {
    const total = SPOTS.reduce((sum, s) => sum + spotArea(s), 0);
    expect(total).toBe(ZONES.reduce((sum, z) => sum + z.w * z.d, 0) - 4);
  });
});
