import type { DecorChoice } from '../lib/decor';
import { describeDecor, onDecor, setDecor } from './decor-state';
import type { Cleanup } from './types';

/** Painel de decoração: estilos prontos e trocas de piso, paredes e tecido. Funciona mesmo antes do 3D carregar. */
export function initDecorPanel(): Cleanup {
  const panel = document.querySelector<HTMLElement>('[data-decor]');
  if (!panel) return () => {};
  const presets = Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-preset]'));
  const chips = Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-decor-key]'));
  const summary = panel.querySelector<HTMLElement>('[data-decor-summary]');

  const onPreset = (e: Event) => setDecor({ preset: (e.currentTarget as HTMLElement).dataset.preset! });
  const onChip = (e: Event) => {
    const el = e.currentTarget as HTMLElement;
    setDecor({ [el.dataset.decorKey!]: el.dataset.decorValue } as Partial<DecorChoice>);
  };
  presets.forEach((b) => b.addEventListener('click', onPreset));
  chips.forEach((b) => b.addEventListener('click', onChip));

  const off = onDecor((decor, choice) => {
    presets.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === choice.preset)));
    chips.forEach((b) => {
      const key = b.dataset.decorKey as 'floor' | 'wall' | 'fabric';
      b.setAttribute('aria-pressed', String(decor[key].id === b.dataset.decorValue));
    });
    if (summary) summary.textContent = describeDecor(decor);
  });

  return () => {
    off();
    presets.forEach((b) => b.removeEventListener('click', onPreset));
    chips.forEach((b) => b.removeEventListener('click', onChip));
  };
}
