import { clamp, dayOfYear, hourOf, lightIntensity, skyColors, sunPosition, type SunPosition } from '../lib/sun';

export interface SunState {
  hour: number;
  day: number;
  position: SunPosition;
  intensity: number;
  /** 0 de dia, 1 em plena noite. */
  night: number;
  sky: { top: string; bottom: string };
}

type Listener = (state: SunState) => void;

const listeners = new Set<Listener>();
let current: SunState | null = null;

function compute(hour: number, day: number): SunState {
  const position = sunPosition(hour, day);
  return {
    hour,
    day,
    position,
    intensity: lightIntensity(position.altitude),
    night: clamp(-position.altitude / 8, 0, 1),
    sky: skyColors(position.altitude),
  };
}

function apply(state: SunState): void {
  const root = document.documentElement.style;
  root.setProperty('--sky-top', state.sky.top);
  root.setProperty('--sky-bottom', state.sky.bottom);
  root.setProperty('--daylight', state.intensity.toFixed(3));
  root.setProperty('--night', state.night.toFixed(3));
  // Luz dourada: forte perto do nascer e do pôr do sol, some com o sol alto ou à noite.
  const alt = state.position.altitude;
  const golden = alt < -5 ? 0 : clamp(1 - Math.abs(alt - 3) / 14, 0, 1);
  root.setProperty('--golden', golden.toFixed(3));
}

export function getSun(): SunState {
  if (!current) {
    const now = new Date();
    current = compute(hourOf(now), dayOfYear(now));
  }
  return current;
}

export function setSun(partial: { hour?: number; day?: number }): SunState {
  const base = getSun();
  current = compute(partial.hour ?? base.hour, partial.day ?? base.day);
  apply(current);
  listeners.forEach((fn) => fn(current as SunState));
  return current;
}

/** Inscreve um ouvinte; ele recebe o estado atual na hora. Devolve a função de remoção. */
export function onSun(fn: Listener): () => void {
  listeners.add(fn);
  fn(getSun());
  return () => listeners.delete(fn);
}

export function initSunState(): () => void {
  apply(getSun());
  return () => listeners.clear();
}
