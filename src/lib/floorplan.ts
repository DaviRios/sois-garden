/** Plantas das tipologias do Soi's Garden. Medidas ilustrativas. */

export interface Room {
  id: string;
  name: string;
  /** Retângulo na planta, em metros (x, y, largura, profundidade). */
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'social' | 'intimo' | 'servico' | 'externo';
  note: string;
}

export interface Typology {
  id: string;
  name: string;
  bedrooms: number;
  suites: number;
  parking: number;
  width: number;
  depth: number;
  rooms: Room[];
}

export const TYPOLOGIES: Typology[] = [
  {
    id: 'duo',
    name: 'Garden Duo',
    bedrooms: 2,
    suites: 1,
    parking: 1,
    width: 12,
    depth: 8,
    rooms: [
      { id: 'varanda', name: 'Varanda jardim', x: 0, y: 0, w: 5, h: 2.2, kind: 'externo', note: 'Floreira integrada e ponto para churrasqueira.' },
      { id: 'estar', name: 'Estar e jantar', x: 0, y: 2.2, w: 5, h: 3.8, kind: 'social', note: 'Porta de vidro piso-teto para a varanda.' },
      { id: 'cozinha', name: 'Cozinha', x: 0, y: 6, w: 3, h: 2, kind: 'servico', note: 'Integrada ao estar por bancada.' },
      { id: 'lavanderia', name: 'Lavanderia', x: 3, y: 6, w: 2, h: 2, kind: 'servico', note: 'Ventilação natural.' },
      { id: 'circulacao', name: 'Circulação', x: 5, y: 3.6, w: 2, h: 4.4, kind: 'social', note: 'Corredor com armário embutido.' },
      { id: 'suite', name: 'Suíte', x: 7, y: 0, w: 5, h: 3.6, kind: 'intimo', note: 'Janela voltada para o norte.' },
      { id: 'banho-suite', name: 'Banho suíte', x: 5, y: 0, w: 2, h: 3.6, kind: 'servico', note: 'Bancada dupla.' },
      { id: 'dormitorio', name: 'Dormitório', x: 7, y: 3.6, w: 5, h: 2.8, kind: 'intimo', note: 'Pode virar home office.' },
      { id: 'banho', name: 'Banho social', x: 7, y: 6.4, w: 2.6, h: 1.6, kind: 'servico', note: 'Iluminação natural.' },
      { id: 'closet', name: 'Rouparia', x: 9.6, y: 6.4, w: 2.4, h: 1.6, kind: 'servico', note: 'Armários sob medida.' },
    ],
  },
  {
    id: 'trio',
    name: 'Garden Trio',
    bedrooms: 3,
    suites: 2,
    parking: 2,
    width: 13,
    depth: 9,
    rooms: [
      { id: 'varanda', name: 'Varanda jardim', x: 0, y: 0, w: 6.5, h: 2.4, kind: 'externo', note: 'Varanda em L com jardineiras.' },
      { id: 'estar', name: 'Estar e jantar', x: 0, y: 2.4, w: 6.5, h: 4, kind: 'social', note: 'Pé-direito de 2,80 m.' },
      { id: 'cozinha', name: 'Cozinha', x: 0, y: 6.4, w: 3.5, h: 2.6, kind: 'servico', note: 'Ilha central opcional.' },
      { id: 'lavanderia', name: 'Lavanderia', x: 3.5, y: 6.4, w: 3, h: 2.6, kind: 'servico', note: 'Espaço para secadora.' },
      { id: 'suite-master', name: 'Suíte master', x: 6.5, y: 0, w: 4.3, h: 3.8, kind: 'intimo', note: 'Closet e vista para o bosque.' },
      { id: 'banho-master', name: 'Banho master', x: 10.8, y: 0, w: 2.2, h: 3.8, kind: 'servico', note: 'Box duplo.' },
      { id: 'suite', name: 'Suíte', x: 6.5, y: 3.8, w: 4.3, h: 2.8, kind: 'intimo', note: 'Janela para o leste.' },
      { id: 'banho-suite', name: 'Banho suíte', x: 10.8, y: 3.8, w: 2.2, h: 2.8, kind: 'servico', note: 'Bancada em pedra.' },
      { id: 'dormitorio', name: 'Dormitório', x: 6.5, y: 6.6, w: 4.3, h: 2.4, kind: 'intimo', note: 'Ideal para escritório.' },
      { id: 'banho', name: 'Banho social', x: 10.8, y: 6.6, w: 2.2, h: 2.4, kind: 'servico', note: 'Atende a área social.' },
    ],
  },
];

export function roomArea(room: Room): number {
  return Math.round(room.w * room.h * 100) / 100;
}

export function totalArea(typology: Typology): number {
  return Math.round(typology.rooms.reduce((sum, r) => sum + r.w * r.h, 0) * 100) / 100;
}

/** Formata área em pt-BR: "18,5 m²". */
export function formatArea(m2: number): string {
  return `${m2.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m²`;
}

/** Verifica se dois cômodos se sobrepõem (tolerância de 1 cm). */
export function roomsOverlap(a: Room, b: Room): boolean {
  const eps = 0.01;
  return a.x + eps < b.x + b.w && b.x + eps < a.x + a.w && a.y + eps < b.y + b.h && b.y + eps < a.y + a.h;
}
