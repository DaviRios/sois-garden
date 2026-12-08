import { describe, expect, it } from 'vitest';
import { digits, formatPhone, isValidPhone, validateLead } from '../src/lib/form';

describe('telefone', () => {
  it('extrai dígitos', () => {
    expect(digits('(11) 98765-4321')).toBe('11987654321');
  });

  it('aceita celular, fixo e +55', () => {
    expect(isValidPhone('(11) 98765-4321')).toBe(true);
    expect(isValidPhone('(11) 3456-7890')).toBe(true);
    expect(isValidPhone('+55 11 98765-4321')).toBe(true);
  });

  it('recusa números curtos e celular sem 9', () => {
    expect(isValidPhone('98765-4321')).toBe(false);
    expect(isValidPhone('11 88765-4321')).toBe(false);
  });

  it('aplica a máscara aos poucos', () => {
    expect(formatPhone('')).toBe('');
    expect(formatPhone('1')).toBe('(1');
    expect(formatPhone('119')).toBe('(11) 9');
    expect(formatPhone('1134567890')).toBe('(11) 3456-7890');
    expect(formatPhone('11987654321')).toBe('(11) 98765-4321');
    expect(formatPhone('119876543210000')).toBe('(11) 98765-4321');
  });
});

describe('validateLead', () => {
  const ok = { name: 'Ana', email: 'ana@exemplo.com', phone: '(11) 98765-4321', typology: 'duo' };

  it('aceita dados válidos', () => {
    expect(validateLead(ok)).toEqual({});
  });

  it('aponta cada campo inválido', () => {
    const errors = validateLead({ name: ' ', email: 'ana@', phone: '123', typology: '' });
    expect(Object.keys(errors).sort()).toEqual(['email', 'name', 'phone', 'typology']);
  });
});
