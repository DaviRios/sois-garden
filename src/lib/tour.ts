/**
 * Planta simplificada do Garden Duo para o passeio em primeira pessoa.
 * Coordenadas em metros: X para leste, Z para sul (norte = Z menor). Origem no canto noroeste da varanda.
 */

export type WallKind = 'wall' | 'glass' | 'railing';

export interface Wall {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  kind: WallKind;
}

export interface Point {
  x: number;
  z: number;
}

export interface Spot extends Point {
  id: string;
  label: string;
  /** Direção do olhar ao chegar, em graus (0 = norte, 90 = leste). */
  heading: number;
  /** Inclinação do olhar ao chegar, em graus (negativo = para baixo). */
  pitch?: number;
  /** Área do ambiente no piso, destacada na planta 3D. */
  room: { x: number; z: number; w: number; d: number };
}

export interface Zone {
  id: string;
  label: string;
  x: number;
  z: number;
  w: number;
  d: number;
  floor: 'wood' | 'tile' | 'deck';
}

export const CEILING = 2.8;
export const EYE_HEIGHT = 1.6;
export const BODY_RADIUS = 0.3;

/** Áreas de piso: varanda, estar e cozinha integrados, suíte e banheiro. */
export const ZONES: Zone[] = [
  { id: 'varanda', label: 'Varanda', x: 0, z: 0, w: 6, d: 2, floor: 'deck' },
  { id: 'estar', label: 'Estar e cozinha', x: 0, z: 2, w: 6, d: 6, floor: 'wood' },
  { id: 'suite', label: 'Suíte', x: 6, z: 2, w: 4, d: 6, floor: 'wood' },
  { id: 'banho', label: 'Banheiro', x: 8, z: 6, w: 2, d: 2, floor: 'tile' },
];

export const WALLS: Wall[] = [
  // Varanda: guarda-corpo de vidro e laterais.
  { x1: 0, z1: 0, x2: 6, z2: 0, kind: 'railing' },
  { x1: 0, z1: 0, x2: 0, z2: 2, kind: 'wall' },
  { x1: 6, z1: 0, x2: 6, z2: 2, kind: 'wall' },
  // Fachada de vidro entre estar e varanda, com a porta de correr aberta (x 2 a 4).
  { x1: 0, z1: 2, x2: 2, z2: 2, kind: 'glass' },
  { x1: 4, z1: 2, x2: 6, z2: 2, kind: 'glass' },
  // Contorno do apartamento.
  { x1: 0, z1: 2, x2: 0, z2: 8, kind: 'wall' },
  { x1: 0, z1: 8, x2: 10, z2: 8, kind: 'wall' },
  { x1: 10, z1: 2, x2: 10, z2: 8, kind: 'wall' },
  // Janela da suíte, voltada para o norte.
  { x1: 6, z1: 2, x2: 10, z2: 2, kind: 'glass' },
  // Parede entre estar e suíte, com porta (z 3 a 4).
  { x1: 6, z1: 2, x2: 6, z2: 3, kind: 'wall' },
  { x1: 6, z1: 4, x2: 6, z2: 8, kind: 'wall' },
  // Banheiro da suíte, com porta (z 6,2 a 7).
  { x1: 8, z1: 6, x2: 10, z2: 6, kind: 'wall' },
  { x1: 8, z1: 7, x2: 8, z2: 8, kind: 'wall' },
];

/** Pontos de parada do passeio. */
export const SPOTS: Spot[] = [
  { id: 'sala', label: 'Estar', x: 3.05, z: 6.95, heading: 10, room: { x: 3, z: 2, w: 3, d: 6 } },
  { id: 'cozinha', label: 'Cozinha e jantar', x: 3.25, z: 4.6, heading: 242, room: { x: 0, z: 2, w: 3, d: 6 } },
  { id: 'varanda', label: 'Varanda', x: 3, z: 1.65, heading: 350, pitch: -9, room: { x: 0, z: 0, w: 6, d: 2 } },
  { id: 'suite', label: 'Suíte', x: 7.2, z: 3.3, heading: 120, room: { x: 6, z: 2, w: 4, d: 4 } },
  { id: 'banho', label: 'Banheiro', x: 8.65, z: 6.55, heading: 100, room: { x: 8, z: 6, w: 2, d: 2 } },
];

/** Ambiente (ponto de parada) cuja área contém o ponto; o banheiro vence a suíte. */
export function spotAt(p: Point, spots: Spot[] = SPOTS): Spot | undefined {
  let found: Spot | undefined;
  for (const s of spots) {
    const r = s.room;
    if (p.x >= r.x && p.x <= r.x + r.w && p.z >= r.z && p.z <= r.z + r.d) found = s;
  }
  // O canto da suíte fora do retângulo (x 6–8, z 6–8) também é suíte.
  if (!found && p.x >= 6 && p.x <= 8 && p.z >= 6 && p.z <= 8) found = spots.find((s) => s.id === 'suite');
  return found;
}

/** Área do ambiente em m². */
export function spotArea(s: Spot): number {
  const extra = s.id === 'suite' ? 4 : 0;
  return s.room.w * s.room.d + extra;
}

export type FurnitureType =
  | 'sofa'
  | 'armchair'
  | 'coffeeTable'
  | 'rug'
  | 'diningTable'
  | 'chair'
  | 'counter'
  | 'island'
  | 'stool'
  | 'pendant'
  | 'floorLamp'
  | 'plant'
  | 'bed'
  | 'nightstand'
  | 'wardrobe'
  | 'outdoorSet'
  | 'planter'
  | 'vanity'
  | 'shower'
  | 'toilet'
  | 'art';

export interface Furniture {
  id: string;
  type: FurnitureType;
  /** Retângulo ocupado no piso (canto noroeste, largura em X, profundidade em Z). */
  x: number;
  z: number;
  w: number;
  d: number;
  /** Para onde o móvel está virado, em graus (0 = norte). */
  facing: number;
  /** Bloqueia a passagem? Tapetes e luminárias de teto não bloqueiam. */
  solid: boolean;
}

const f = (id: string, type: FurnitureType, x: number, z: number, w: number, d: number, facing = 0, solid = true): Furniture => ({
  id,
  type,
  x,
  z,
  w,
  d,
  facing,
  solid,
});

/** Mobiliário do decorado. As decorações mudam cores e materiais, não a posição. */
export const FURNITURE: Furniture[] = [
  // Cozinha
  f('bancada', 'counter', 0.2, 7.4, 3.2, 0.6, 0),
  f('ilha', 'island', 0.7, 6.0, 2.0, 0.7, 0),
  f('banqueta-1', 'stool', 0.85, 5.4, 0.4, 0.4),
  f('banqueta-2', 'stool', 1.5, 5.4, 0.4, 0.4),
  f('banqueta-3', 'stool', 2.15, 5.4, 0.4, 0.4),
  // Jantar
  f('mesa', 'diningTable', 0.7, 3.3, 1.6, 0.9),
  f('cadeira-1', 'chair', 0.85, 2.8, 0.45, 0.45, 180),
  f('cadeira-2', 'chair', 1.7, 2.8, 0.45, 0.45, 180),
  f('cadeira-3', 'chair', 0.85, 4.25, 0.45, 0.45, 0),
  f('cadeira-4', 'chair', 1.7, 4.25, 0.45, 0.45, 0),
  f('pendente-mesa', 'pendant', 1.3, 3.55, 0.4, 0.4, 0, false),
  // Estar
  f('tapete', 'rug', 3.2, 3.9, 2.7, 2.3, 0, false),
  f('sofa', 'sofa', 3.4, 5.7, 2.3, 0.9, 0),
  f('mesa-centro', 'coffeeTable', 3.9, 4.5, 1.2, 0.6),
  f('poltrona', 'armchair', 5.1, 4.4, 0.75, 0.75, 270),
  f('luminaria', 'floorLamp', 5.55, 6.15, 0.3, 0.3),
  f('pendente-estar', 'pendant', 4.3, 4.6, 0.4, 0.4, 0, false),
  f('quadro', 'art', 0.07, 5.0, 0.04, 1.2, 90, false),
  // Plantas (as decorações mostram mais ou menos delas, nesta ordem)
  f('planta-1', 'plant', 5.5, 2.3, 0.4, 0.4),
  f('planta-2', 'plant', 0.25, 2.3, 0.4, 0.4),
  f('planta-3', 'plant', 9.5, 2.3, 0.4, 0.4),
  f('planta-4', 'plant', 3.0, 7.45, 0.4, 0.4),
  f('planta-5', 'plant', 5.5, 7.4, 0.4, 0.4),
  // Varanda
  f('conjunto-varanda', 'outdoorSet', 0.35, 0.55, 1.85, 0.8),
  f('floreira', 'planter', 3.0, 0.08, 2.9, 0.45),
  // Suíte
  f('cama', 'bed', 7.9, 3.6, 2.1, 1.9, 270),
  f('criado-1', 'nightstand', 9.55, 3.1, 0.45, 0.45),
  f('criado-2', 'nightstand', 9.55, 5.55, 0.45, 0.4),
  f('armario', 'wardrobe', 6.0, 4.4, 0.6, 3.4, 90),
  // Banheiro
  f('bancada-banho', 'vanity', 8.3, 7.5, 1.2, 0.5, 0),
  f('box', 'shower', 9.1, 6.0, 0.9, 0.9),
  f('vaso', 'toilet', 9.55, 7.05, 0.45, 0.45, 270),
];

/** Distância de um ponto a um retângulo do piso (0 se estiver dentro). */
export function distanceToRect(p: Point, r: { x: number; z: number; w: number; d: number }): number {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w));
  const dz = Math.max(r.z - p.z, 0, p.z - (r.z + r.d));
  return Math.hypot(dx, dz);
}

export function hitsFurniture(p: Point, items: Furniture[] = FURNITURE, radius = BODY_RADIUS): boolean {
  return items.some((it) => it.solid && distanceToRect(p, it) < radius);
}

/** Distância de um ponto a um segmento de parede. */
export function distanceToWall(p: Point, w: Wall): number {
  const dx = w.x2 - w.x1;
  const dz = w.z2 - w.z1;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - w.x1) * dx + (p.z - w.z1) * dz) / len2));
  return Math.hypot(p.x - (w.x1 + t * dx), p.z - (w.z1 + t * dz));
}

export function collides(p: Point, walls: Wall[] = WALLS, radius = BODY_RADIUS, items: Furniture[] = FURNITURE): boolean {
  return walls.some((w) => distanceToWall(p, w) < radius) || hitsFurniture(p, items, radius);
}

/** O ponto está sobre algum piso do apartamento? */
export function onFloor(p: Point, zones: Zone[] = ZONES): boolean {
  return zones.some((z) => p.x >= z.x && p.x <= z.x + z.w && p.z >= z.z && p.z <= z.z + z.d);
}

/** Zona em que o ponto está (a mais específica, ou seja, a última da lista que contém o ponto). */
export function zoneAt(p: Point, zones: Zone[] = ZONES): Zone | undefined {
  let found: Zone | undefined;
  for (const z of zones) if (p.x >= z.x && p.x <= z.x + z.w && p.z >= z.z && p.z <= z.z + z.d) found = z;
  return found;
}

/**
 * Move de `from` para `to` sem atravessar paredes nem sair do piso.
 * Se o caminho direto bater, tenta deslizar em cada eixo; se nada der, fica parado.
 * O passo é subdividido para não "pular" paredes finas.
 */
export function resolveMove(
  from: Point,
  to: Point,
  walls: Wall[] = WALLS,
  radius = BODY_RADIUS,
  items: Furniture[] = FURNITURE,
): Point {
  const ok = (p: Point) => !collides(p, walls, radius, items) && onFloor(p);
  const dist = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(dist / (radius / 2)));
  let cur = { ...from };
  for (let i = 1; i <= steps; i++) {
    const target = { x: from.x + ((to.x - from.x) * i) / steps, z: from.z + ((to.z - from.z) * i) / steps };
    if (ok(target)) {
      cur = target;
      continue;
    }
    const slideX = { x: target.x, z: cur.z };
    const slideZ = { x: cur.x, z: target.z };
    if (ok(slideX)) cur = slideX;
    else if (ok(slideZ)) cur = slideZ;
    else break;
  }
  return cur;
}

/** Converte direção em graus (0 = norte) no vetor de avanço no plano. */
export function headingVector(headingDeg: number): Point {
  const r = (headingDeg * Math.PI) / 180;
  return { x: Math.sin(r), z: -Math.cos(r) };
}
