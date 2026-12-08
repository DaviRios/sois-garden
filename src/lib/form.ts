/** Validação do formulário de interesse. */

export interface LeadInput {
  name: string;
  email: string;
  phone: string;
  typology: string;
}

export type LeadErrors = Partial<Record<keyof LeadInput, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Mantém só dígitos. */
export function digits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Telefone brasileiro com DDD: 10 ou 11 dígitos (celular começa com 9). */
export function isValidPhone(value: string): boolean {
  let d = digits(value);
  if (d.length === 13 && d.startsWith('55')) d = d.slice(2);
  if (d.length === 11) return d[2] === '9';
  return d.length === 10;
}

/** Máscara progressiva: (11) 98765-4321. */
export function formatPhone(value: string): string {
  const d = digits(value).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  const split = d.length === 11 ? 5 : 4;
  if (rest.length <= split) return `(${ddd}) ${rest}`;
  return `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`;
}

export function validateLead(input: LeadInput): LeadErrors {
  const errors: LeadErrors = {};
  if (input.name.trim().length < 2) errors.name = 'Informe seu nome.';
  if (!EMAIL_RE.test(input.email.trim())) errors.email = 'Informe um e-mail válido.';
  if (!isValidPhone(input.phone)) errors.phone = 'Informe um telefone com DDD.';
  if (!input.typology) errors.typology = 'Escolha uma planta.';
  return errors;
}
