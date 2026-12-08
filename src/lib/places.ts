/**
 * Bairro fictício Jardim Aurora, na cidade fictícia de Vale Sereno.
 * Coordenadas em unidades do mapa SVG (1000 x 640). Nenhum lugar é real.
 */

export type Category = 'mercado' | 'farmacia' | 'hospital' | 'conveniencia' | 'shopping' | 'parque';

export interface Place {
  id: string;
  name: string;
  category: Category;
  x: number;
  y: number;
  description: string;
}

export interface CategoryInfo {
  label: string;
  plural: string;
  color: string;
}

export const CATEGORIES: Record<Category, CategoryInfo> = {
  mercado: { label: 'Mercado', plural: 'Mercados', color: '#d9a77c' },
  farmacia: { label: 'Farmácia', plural: 'Farmácias', color: '#c9705a' },
  hospital: { label: 'Hospital', plural: 'Hospitais', color: '#b5524a' },
  conveniencia: { label: 'Conveniência', plural: 'Conveniências', color: '#a8875e' },
  shopping: { label: 'Shopping', plural: 'Shoppings', color: '#6c7f9c' },
  parque: { label: 'Parque', plural: 'Parques', color: '#315c49' },
};

export const ADDRESS = {
  street: 'Rua das Magnólias, 210',
  district: 'Jardim Aurora',
  city: 'Vale Sereno',
  note: 'Endereço fictício, criado para esta demonstração.',
};

/** Posição do Soi's Garden no mapa. */
export const SITE = { x: 574, y: 432 };

/** Escala do mapa: metros por unidade SVG. */
export const METERS_PER_UNIT = 2.5;

/** Fator de desvio das ruas em relação à linha reta. */
export const DETOUR_FACTOR = 1.3;

/** Velocidade média de caminhada, em metros por minuto. */
export const WALK_SPEED = 80;

export const PLACES: Place[] = [
  {
    id: 'mercado-bom-cultivo',
    name: 'Mercado Bom Cultivo',
    category: 'mercado',
    x: 560,
    y: 262,
    description: 'Hortifrúti, padaria artesanal e empório de orgânicos.',
  },
  {
    id: 'farmacia-alecrim',
    name: 'Farmácia Alecrim',
    category: 'farmacia',
    x: 400,
    y: 380,
    description: 'Aberta das 7h às 23h, com manipulação.',
  },
  {
    id: 'hospital-vale-sereno',
    name: 'Hospital Vale Sereno',
    category: 'hospital',
    x: 760,
    y: 470,
    description: 'Pronto-socorro 24h e centro de especialidades.',
  },
  {
    id: 'conveniencia-orvalho',
    name: 'Conveniência Orvalho 24h',
    category: 'conveniencia',
    x: 505,
    y: 372,
    description: 'Café, itens do dia a dia e entregas no bairro.',
  },
  {
    id: 'shopping-ipe',
    name: 'Shopping Ipê Boulevard',
    category: 'shopping',
    x: 230,
    y: 170,
    description: 'Lojas, cinema e praça de alimentação a céu aberto.',
  },
  {
    id: 'parque-magnolias',
    name: 'Parque das Magnólias',
    category: 'parque',
    x: 395,
    y: 250,
    description: 'Pista de corrida, lago e espaço pet.',
  },
  {
    id: 'bosque-riacho',
    name: 'Bosque do Riacho',
    category: 'parque',
    x: 640,
    y: 140,
    description: 'Trilha sombreada ao longo do riacho Sereno.',
  },
];

/** Distância em linha reta, em metros, entre dois pontos do mapa. */
export function straightDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y) * METERS_PER_UNIT;
}

/** Distância estimada a pé, em metros, a partir do empreendimento. */
export function walkingDistance(place: { x: number; y: number }, origin = SITE): number {
  return Math.round(straightDistance(origin, place) * DETOUR_FACTOR);
}

/** Minutos de caminhada (arredondados para cima, mínimo 1). */
export function walkingMinutes(meters: number): number {
  return Math.max(1, Math.ceil(meters / WALK_SPEED));
}

/** Formata distância em português: "350 m" ou "1,2 km". */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
}

export interface PlaceWithDistance extends Place {
  meters: number;
  minutes: number;
}

/** Lugares com distância calculada, do mais próximo ao mais distante. */
export function placesByDistance(places: Place[] = PLACES, origin = SITE): PlaceWithDistance[] {
  return places
    .map((p) => {
      const meters = walkingDistance(p, origin);
      return { ...p, meters, minutes: walkingMinutes(meters) };
    })
    .sort((a, b) => a.meters - b.meters);
}

/** Filtra por categoria; "todos" devolve a lista inteira. */
export function filterPlaces<T extends Place>(places: T[], category: Category | 'todos'): T[] {
  return category === 'todos' ? places : places.filter((p) => p.category === category);
}

/** Lugar mais próximo de cada categoria. */
export function nearestByCategory(places: Place[] = PLACES, origin = SITE): Partial<Record<Category, PlaceWithDistance>> {
  const result: Partial<Record<Category, PlaceWithDistance>> = {};
  for (const place of placesByDistance(places, origin)) {
    if (!result[place.category]) result[place.category] = place;
  }
  return result;
}
