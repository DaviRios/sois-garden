/** Estilos de decoração do passeio virtual e opções de personalização. */

export interface Option {
  id: string;
  label: string;
  color: string;
}

export interface DecorPreset {
  id: string;
  name: string;
  description: string;
  floor: string;
  wall: string;
  fabric: string;
  /** Madeira dos móveis. */
  wood: string;
  /** Pés, puxadores e luminárias. */
  metal: string;
  rug: string;
  accent: string;
  /** Quantidade de plantas espalhadas (0 a 1). */
  plants: number;
  /** Tom da luz das luminárias à noite. */
  lampColor: string;
}

export const FLOORS: Option[] = [
  { id: 'carvalho', label: 'Carvalho claro', color: '#c8a27a' },
  { id: 'cumaru', label: 'Cumaru', color: '#8a5a3b' },
  { id: 'cimento', label: 'Cimento queimado', color: '#9a9690' },
];

export const WALL_COLORS: Option[] = [
  { id: 'off-white', label: 'Off-white', color: '#f1ede4' },
  { id: 'salvia', label: 'Sálvia', color: '#c9d6c9' },
  { id: 'argila', label: 'Argila', color: '#e2c6ad' },
  { id: 'grafite', label: 'Grafite', color: '#5a5f5c' },
];

export const FABRICS: Option[] = [
  { id: 'linho', label: 'Linho cru', color: '#d9d0c1' },
  { id: 'floresta', label: 'Veludo floresta', color: '#315c49' },
  { id: 'terracota', label: 'Terracota', color: '#b8663f' },
  { id: 'couro', label: 'Couro conhaque', color: '#7a4a2a' },
];

export const PRESETS: DecorPreset[] = [
  {
    id: 'natural',
    name: 'Natural',
    description: 'Madeira clara, linho e muitas plantas.',
    floor: 'carvalho',
    wall: 'off-white',
    fabric: 'linho',
    wood: '#c9a27c',
    metal: '#2b2b2b',
    rug: '#e8e0d0',
    accent: '#92b5a0',
    plants: 0.8,
    lampColor: '#ffd6a0',
  },
  {
    id: 'urbano',
    name: 'Urbano',
    description: 'Cimento queimado, couro e metal preto.',
    floor: 'cimento',
    wall: 'grafite',
    fabric: 'couro',
    wood: '#4a3a2e',
    metal: '#151515',
    rug: '#3d3d3d',
    accent: '#d9a77c',
    plants: 0.35,
    lampColor: '#ffc98a',
  },
  {
    id: 'tropical',
    name: 'Tropical',
    description: 'Cumaru, verde floresta, terracota e palhinha.',
    floor: 'cumaru',
    wall: 'salvia',
    fabric: 'floresta',
    wood: '#b3874f',
    metal: '#6b5a3e',
    rug: '#d9a77c',
    accent: '#b8663f',
    plants: 1,
    lampColor: '#ffcf96',
  },
];

export interface DecorChoice {
  preset: string;
  floor?: string;
  wall?: string;
  fabric?: string;
}

export interface ResolvedDecor extends Omit<DecorPreset, 'floor' | 'wall' | 'fabric'> {
  floor: Option;
  wall: Option;
  fabric: Option;
}

function pick(list: Option[], id: string | undefined, fallback: string): Option {
  return list.find((o) => o.id === id) ?? list.find((o) => o.id === fallback) ?? list[0];
}

/** Junta o estilo escolhido com as trocas feitas pelo visitante. Ids desconhecidos voltam ao padrão do estilo. */
export function resolveDecor(choice: DecorChoice): ResolvedDecor {
  const preset = PRESETS.find((p) => p.id === choice.preset) ?? PRESETS[0];
  return {
    ...preset,
    floor: pick(FLOORS, choice.floor, preset.floor),
    wall: pick(WALL_COLORS, choice.wall, preset.wall),
    fabric: pick(FABRICS, choice.fabric, preset.fabric),
  };
}

/** Escolha inicial de um estilo, sem trocas. */
export function presetChoice(id: string): DecorChoice {
  const preset = PRESETS.find((p) => p.id === id) ?? PRESETS[0];
  return { preset: preset.id, floor: preset.floor, wall: preset.wall, fabric: preset.fabric };
}

/** Resumo legível da decoração, para leitores de tela. */
export function describeDecor(d: ResolvedDecor): string {
  return `Estilo ${d.name}: piso ${d.floor.label.toLowerCase()}, paredes ${d.wall.label.toLowerCase()} e sofá em ${d.fabric.label.toLowerCase()}.`;
}
