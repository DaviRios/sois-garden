/**
 * Unidades do Soi's Garden por andar: dez andares, dois apartamentos por andar
 * (final 01 = Garden Duo, final 02 = Garden Trio). Preços e situação são fictícios.
 */
import { TYPOLOGIES, totalArea, type Typology } from './floorplan';

export const FLOOR_COUNT = 10;
export const UNITS_PER_FLOOR = 2;

export type UnitStatus = 'disponivel' | 'reservado' | 'vendido';

export interface Unit {
  /** Número do apartamento, como "701". */
  id: string;
  floor: number;
  typology: Typology;
  area: number;
  price: number;
  status: UnitStatus;
}

export const STATUS_LABEL: Record<UnitStatus, string> = {
  disponivel: 'Disponível',
  reservado: 'Reservado',
  vendido: 'Vendido',
};

/** Situação de vendas (fictícia). O que não está aqui está disponível. */
const SOLD = new Set(['101', '102', '201', '302', '401', '502', '902', '1002']);
const RESERVED = new Set(['202', '601', '801', '1001']);

/** Preço por m² sobe com o andar: mais vista e mais luz. */
export const BASE_PRICE_M2 = 11800;
export const FLOOR_PREMIUM_M2 = 220;

export function unitPrice(area: number, floor: number): number {
  if (floor < 1 || floor > FLOOR_COUNT) throw new Error('Andar inválido');
  return Math.round((area * (BASE_PRICE_M2 + (floor - 1) * FLOOR_PREMIUM_M2)) / 1000) * 1000;
}

export function unitStatus(id: string): UnitStatus {
  if (SOLD.has(id)) return 'vendido';
  if (RESERVED.has(id)) return 'reservado';
  return 'disponivel';
}

export function floorUnits(floor: number): Unit[] {
  if (!Number.isInteger(floor) || floor < 1 || floor > FLOOR_COUNT) throw new Error('Andar inválido');
  return TYPOLOGIES.slice(0, UNITS_PER_FLOOR).map((typology, i) => {
    const id = `${floor}0${i + 1}`;
    const area = totalArea(typology);
    return { id, floor, typology, area, price: unitPrice(area, floor), status: unitStatus(id) };
  });
}

/** Todos os andares, do mais alto para o mais baixo (como aparecem na fachada). */
export const FLOORS: number[] = Array.from({ length: FLOOR_COUNT }, (_, i) => FLOOR_COUNT - i);

export const ALL_UNITS: Unit[] = FLOORS.flatMap(floorUnits);

export interface FloorSummary {
  floor: number;
  available: number;
  /** Menor preço entre as unidades disponíveis, ou null se não houver. */
  from: number | null;
}

export function floorSummary(floor: number): FloorSummary {
  const open = floorUnits(floor).filter((u) => u.status === 'disponivel');
  return { floor, available: open.length, from: open.length ? Math.min(...open.map((u) => u.price)) : null };
}

/** "R$ 1.234.000" */
export function formatPrice(value: number): string {
  return `R$ ${Math.round(value).toLocaleString('pt-BR')}`;
}

/** "7º andar" */
export function floorLabel(floor: number): string {
  return `${floor}º andar`;
}

/**
 * Faixas de cada andar sobre a foto da torre (PHOTOS.tower, 1000 × 1497 px).
 * Centros das linhas de janelas, de cima (10º) para baixo (1º), medidos na foto.
 */
export const FACADE = {
  width: 1000,
  height: 1497,
  left: 105,
  right: 845,
  rows: [340, 447, 557, 668, 781, 895, 1010, 1128, 1245, 1365],
} as const;

export interface Band {
  floor: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Retângulo de um andar na foto: vai do meio do vão de cima ao meio do vão de baixo. */
export function floorBand(floor: number): Band {
  if (!Number.isInteger(floor) || floor < 1 || floor > FLOOR_COUNT) throw new Error('Andar inválido');
  const rows = FACADE.rows;
  const i = FLOOR_COUNT - floor;
  const c = rows[i];
  const up = i > 0 ? (rows[i - 1] + c) / 2 : c - (rows[1] - rows[0]) / 2;
  const down = i < rows.length - 1 ? (c + rows[i + 1]) / 2 : c + (rows[i] - rows[i - 1]) / 2;
  return { floor, x: FACADE.left, y: up, w: FACADE.right - FACADE.left, h: down - up };
}
