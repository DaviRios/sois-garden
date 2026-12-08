/**
 * Cálculos de posição solar e cor do céu.
 *
 * Modelo simplificado (declinação de Cooper e ângulo horário em hora solar),
 * suficiente para ilustrar a insolação do empreendimento ao longo do dia.
 */

export interface SunPosition {
  /** Altura do sol acima do horizonte, em graus (negativo = abaixo). */
  altitude: number;
  /** Azimute em graus, a partir do norte, sentido horário (0 = N, 90 = L). */
  azimuth: number;
}

/** Latitude fictícia do bairro Jardim Aurora, em Vale Sereno. */
export const SITE_LATITUDE = -23.2;

const DEG = Math.PI / 180;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Declinação solar em graus para o dia do ano (1 a 365). */
export function solarDeclination(dayOfYear: number): number {
  return -23.44 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear + 10));
}

/** Dia do ano (1 a 366) para uma data. */
export function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const current = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((current - start) / 86_400_000);
}

/**
 * Posição do sol para uma hora solar local (0 a 24, decimal),
 * um dia do ano e uma latitude.
 */
export function sunPosition(hour: number, day: number, latitude = SITE_LATITUDE): SunPosition {
  const phi = latitude * DEG;
  const delta = solarDeclination(day) * DEG;
  const h = (hour - 12) * 15 * DEG;

  const sinAlt = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(h);
  const altitude = Math.asin(clamp(sinAlt, -1, 1)) / DEG;

  // Azimute medido a partir do sul (positivo para oeste) e convertido para "a partir do norte".
  const azSouth = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(phi) - Math.tan(delta) * Math.cos(phi));
  const azimuth = (azSouth / DEG + 180 + 360) % 360;

  return { altitude, azimuth };
}

/** Horários de nascer e pôr do sol (hora solar decimal). */
export function daylight(day: number, latitude = SITE_LATITUDE): { sunrise: number; sunset: number } {
  const phi = latitude * DEG;
  const delta = solarDeclination(day) * DEG;
  const cosH0 = clamp(-Math.tan(phi) * Math.tan(delta), -1, 1);
  const h0 = Math.acos(cosH0) / DEG / 15;
  return { sunrise: 12 - h0, sunset: 12 + h0 };
}

/** Converte a posição solar em um vetor 3D (Y para cima, -Z = norte). */
export function sunVector({ altitude, azimuth }: SunPosition, distance = 1): [number, number, number] {
  const alt = altitude * DEG;
  const az = azimuth * DEG;
  const horizontal = Math.cos(alt) * distance;
  return [Math.sin(az) * horizontal, Math.sin(alt) * distance, -Math.cos(az) * horizontal];
}

/** Formata hora decimal como "HH:MM". */
export function formatHour(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  let h = Math.floor(normalized);
  let m = Math.round((normalized - h) * 60);
  if (m === 60) {
    m = 0;
    h = (h + 1) % 24;
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Hora decimal de uma data (horário local). */
export function hourOf(date: Date): number {
  return date.getHours() + date.getMinutes() / 60;
}

export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
}

export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const k = clamp(t, 0, 1);
  return rgbToHex([ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k, ca[2] + (cb[2] - ca[2]) * k]);
}

export interface SkyStop {
  altitude: number;
  top: string;
  bottom: string;
}

/** Paradas de cor do céu por altura solar, derivadas da paleta do projeto. */
export const SKY_STOPS: SkyStop[] = [
  { altitude: -18, top: '#141c18', bottom: '#25332d' },
  { altitude: -6, top: '#25332d', bottom: '#4a5a52' },
  { altitude: 0, top: '#5f7d6c', bottom: '#d9a77c' },
  { altitude: 8, top: '#7fa48e', bottom: '#ecc9a5' },
  { altitude: 25, top: '#92b5a0', bottom: '#e6e4d6' },
  { altitude: 60, top: '#86ad97', bottom: '#f2eee5' },
];

/** Gradiente do céu (topo e base) para uma altura solar. */
export function skyColors(altitude: number): { top: string; bottom: string } {
  const stops = SKY_STOPS;
  if (altitude <= stops[0].altitude) return { top: stops[0].top, bottom: stops[0].bottom };
  const last = stops[stops.length - 1];
  if (altitude >= last.altitude) return { top: last.top, bottom: last.bottom };
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (altitude >= a.altitude && altitude <= b.altitude) {
      const t = (altitude - a.altitude) / (b.altitude - a.altitude);
      return { top: mixHex(a.top, b.top, t), bottom: mixHex(a.bottom, b.bottom, t) };
    }
  }
  return { top: last.top, bottom: last.bottom };
}

/** Intensidade relativa da luz do sol (0 a 1) a partir da altura. */
export function lightIntensity(altitude: number): number {
  if (altitude <= -6) return 0;
  if (altitude <= 0) return ((altitude + 6) / 6) * 0.15;
  return clamp(0.15 + Math.sin(altitude * DEG) * 1.1, 0, 1);
}

/** Descrição curta do momento do dia, para o leitor de tela e a legenda. */
export function periodLabel(hour: number, day: number, latitude = SITE_LATITUDE): string {
  const { sunrise, sunset } = daylight(day, latitude);
  if (hour < sunrise - 0.5 || hour > sunset + 0.5) return 'Noite';
  if (hour < sunrise + 0.75) return 'Nascer do sol';
  if (hour > sunset - 0.75) return 'Pôr do sol';
  if (hour < 11) return 'Manhã';
  if (hour < 14) return 'Meio-dia';
  return 'Tarde';
}

const CARDINALS = ['Norte', 'Nordeste', 'Leste', 'Sudeste', 'Sul', 'Sudoeste', 'Oeste', 'Noroeste'];

/** Nome do ponto cardeal ou colateral mais próximo do azimute. */
export function cardinal(azimuth: number): string {
  const normalized = ((azimuth % 360) + 360) % 360;
  return CARDINALS[Math.round(normalized / 45) % 8];
}
