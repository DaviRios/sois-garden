import { describe, expect, it } from 'vitest';
import { FABRICS, FLOORS, PRESETS, WALL_COLORS, describeDecor, presetChoice, resolveDecor } from '../src/lib/decor';

const HEX = /^#[0-9a-f]{6}$/i;

describe('decorações', () => {
  it('tem três estilos prontos com ids únicos', () => {
    expect(PRESETS.map((p) => p.id)).toEqual(['natural', 'urbano', 'tropical']);
  });

  it('cada estilo aponta para opções que existem', () => {
    for (const p of PRESETS) {
      expect(FLOORS.some((o) => o.id === p.floor), p.id).toBe(true);
      expect(WALL_COLORS.some((o) => o.id === p.wall), p.id).toBe(true);
      expect(FABRICS.some((o) => o.id === p.fabric), p.id).toBe(true);
      for (const c of [p.wood, p.metal, p.rug, p.accent, p.lampColor]) expect(c).toMatch(HEX);
      expect(p.plants).toBeGreaterThanOrEqual(0);
      expect(p.plants).toBeLessThanOrEqual(1);
    }
  });

  it('todas as opções têm cor hexadecimal', () => {
    for (const o of [...FLOORS, ...WALL_COLORS, ...FABRICS]) expect(o.color).toMatch(HEX);
  });

  it('aplica o estilo sem trocas', () => {
    const d = resolveDecor({ preset: 'urbano' });
    expect(d.floor.id).toBe('cimento');
    expect(d.wall.id).toBe('grafite');
    expect(d.fabric.id).toBe('couro');
  });

  it('respeita as trocas do visitante', () => {
    const d = resolveDecor({ preset: 'urbano', fabric: 'terracota', wall: 'salvia' });
    expect(d.fabric.id).toBe('terracota');
    expect(d.wall.id).toBe('salvia');
    expect(d.floor.id).toBe('cimento');
  });

  it('volta ao padrão com estilo ou opção desconhecidos', () => {
    expect(resolveDecor({ preset: 'xyz' }).id).toBe('natural');
    expect(resolveDecor({ preset: 'tropical', floor: 'marmore' }).floor.id).toBe('cumaru');
  });

  it('gera a escolha inicial de um estilo', () => {
    expect(presetChoice('tropical')).toEqual({ preset: 'tropical', floor: 'cumaru', wall: 'salvia', fabric: 'floresta' });
  });

  it('descreve a decoração em português', () => {
    expect(describeDecor(resolveDecor({ preset: 'natural' }))).toBe(
      'Estilo Natural: piso carvalho claro, paredes off-white e sofá em linho cru.',
    );
  });
});
