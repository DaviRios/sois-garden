import { describe, expect, it } from 'vitest';
import {
  cardinal,
  dayOfYear,
  daylight,
  formatHour,
  hexToRgb,
  lightIntensity,
  mixHex,
  periodLabel,
  rgbToHex,
  skyColors,
  solarDeclination,
  sunPosition,
  sunVector,
} from '../src/lib/sun';

const JUNE_SOLSTICE = 172;
const DEC_SOLSTICE = 355;
const EQUINOX = 80;

describe('solarDeclination', () => {
  it('fica perto de +23,4° no solstício de junho e -23,4° no de dezembro', () => {
    expect(solarDeclination(JUNE_SOLSTICE)).toBeCloseTo(23.44, 0);
    expect(solarDeclination(DEC_SOLSTICE)).toBeCloseTo(-23.44, 0);
  });

  it('fica perto de zero no equinócio', () => {
    expect(Math.abs(solarDeclination(EQUINOX))).toBeLessThan(1.5);
  });
});

describe('dayOfYear', () => {
  it('conta 1 de janeiro como dia 1 e 31 de dezembro como 365', () => {
    expect(dayOfYear(new Date(2026, 0, 1))).toBe(1);
    expect(dayOfYear(new Date(2026, 11, 31))).toBe(365);
  });
});

describe('sunPosition', () => {
  it('ao meio-dia de dezembro no trópico o sol está quase a pino', () => {
    const { altitude } = sunPosition(12, DEC_SOLSTICE, -23.44);
    expect(altitude).toBeGreaterThan(89);
  });

  it('ao meio-dia de junho no hemisfério sul o sol fica ao norte', () => {
    const { altitude, azimuth } = sunPosition(12, JUNE_SOLSTICE, -23.2);
    expect(altitude).toBeCloseTo(90 - 23.2 - 23.44, 0);
    expect(azimuth < 1 || azimuth > 359).toBe(true);
  });

  it('nasce a leste e se põe a oeste', () => {
    expect(sunPosition(7, EQUINOX).azimuth).toBeGreaterThan(45);
    expect(sunPosition(7, EQUINOX).azimuth).toBeLessThan(135);
    expect(sunPosition(17, EQUINOX).azimuth).toBeGreaterThan(225);
    expect(sunPosition(17, EQUINOX).azimuth).toBeLessThan(315);
  });

  it('fica abaixo do horizonte à meia-noite', () => {
    expect(sunPosition(0, EQUINOX).altitude).toBeLessThan(0);
  });

  it('é simétrico em relação ao meio-dia', () => {
    const am = sunPosition(9, 100);
    const pm = sunPosition(15, 100);
    expect(am.altitude).toBeCloseTo(pm.altitude, 6);
    expect(am.azimuth + pm.azimuth).toBeCloseTo(360, 6);
  });
});

describe('daylight', () => {
  it('no equador o dia tem 12 horas', () => {
    const { sunrise, sunset } = daylight(EQUINOX, 0);
    expect(sunrise).toBeCloseTo(6, 5);
    expect(sunset).toBeCloseTo(18, 5);
  });

  it('no hemisfério sul o dia é mais longo em dezembro', () => {
    const dec = daylight(DEC_SOLSTICE);
    const jun = daylight(JUNE_SOLSTICE);
    expect(dec.sunset - dec.sunrise).toBeGreaterThan(jun.sunset - jun.sunrise);
  });

  it('o sol nasce com altura zero', () => {
    const { sunrise } = daylight(DEC_SOLSTICE);
    expect(sunPosition(sunrise, DEC_SOLSTICE).altitude).toBeCloseTo(0, 6);
  });
});

describe('sunVector', () => {
  it('aponta para cima quando o sol está a pino', () => {
    const [x, y, z] = sunVector({ altitude: 90, azimuth: 0 });
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(1);
    expect(z).toBeCloseTo(0);
  });

  it('usa -Z para o norte e +X para o leste', () => {
    expect(sunVector({ altitude: 0, azimuth: 0 })[2]).toBeCloseTo(-1);
    expect(sunVector({ altitude: 0, azimuth: 90 })[0]).toBeCloseTo(1);
  });

  it('respeita a distância', () => {
    const v = sunVector({ altitude: 30, azimuth: 120 }, 10);
    expect(Math.hypot(...v)).toBeCloseTo(10);
  });
});

describe('formatHour', () => {
  it('formata horas decimais', () => {
    expect(formatHour(6.5)).toBe('06:30');
    expect(formatHour(17.25)).toBe('17:15');
    expect(formatHour(0)).toBe('00:00');
  });

  it('arredonda 59,99 minutos para a hora seguinte', () => {
    expect(formatHour(8.9999)).toBe('09:00');
    expect(formatHour(23.9999)).toBe('00:00');
  });
});

describe('cores', () => {
  it('converte hex para rgb e de volta', () => {
    expect(hexToRgb('#315C49')).toEqual([49, 92, 73]);
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
    expect(rgbToHex([49, 92, 73])).toBe('#315c49');
  });

  it('mistura cores nos extremos e no meio', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
  });

  it('o céu da noite é mais escuro que o do meio-dia', () => {
    const lum = (hex: string) => hexToRgb(hex).reduce((a, b) => a + b, 0);
    expect(lum(skyColors(-30).top)).toBeLessThan(lum(skyColors(70).top));
    expect(skyColors(70).bottom).toBe('#f2eee5');
  });
});

describe('lightIntensity', () => {
  it('é zero à noite, cresce com a altura e não passa de 1', () => {
    expect(lightIntensity(-20)).toBe(0);
    expect(lightIntensity(10)).toBeLessThan(lightIntensity(50));
    expect(lightIntensity(90)).toBeLessThanOrEqual(1);
  });
});

describe('periodLabel', () => {
  it('nomeia os períodos do dia', () => {
    expect(periodLabel(2, EQUINOX)).toBe('Noite');
    expect(periodLabel(9, EQUINOX)).toBe('Manhã');
    expect(periodLabel(12.5, EQUINOX)).toBe('Meio-dia');
    expect(periodLabel(15, EQUINOX)).toBe('Tarde');
  });
});

describe('cardinal', () => {
  it('converte azimute em ponto cardeal', () => {
    expect(cardinal(0)).toBe('Norte');
    expect(cardinal(359)).toBe('Norte');
    expect(cardinal(44)).toBe('Nordeste');
    expect(cardinal(90)).toBe('Leste');
    expect(cardinal(181)).toBe('Sul');
    expect(cardinal(-90)).toBe('Oeste');
  });
});
