import { describeDecor, presetChoice, resolveDecor, type DecorChoice, type ResolvedDecor } from '../lib/decor';

type Listener = (decor: ResolvedDecor, choice: DecorChoice) => void;

const listeners = new Set<Listener>();
let choice: DecorChoice = presetChoice('natural');

export function getDecor(): ResolvedDecor {
  return resolveDecor(choice);
}

export function getChoice(): DecorChoice {
  return { ...choice };
}

export function setDecor(next: Partial<DecorChoice>): void {
  choice = next.preset && next.preset !== choice.preset ? { ...presetChoice(next.preset), ...next } : { ...choice, ...next };
  const decor = resolveDecor(choice);
  listeners.forEach((fn) => fn(decor, getChoice()));
}

export function onDecor(fn: Listener): () => void {
  listeners.add(fn);
  fn(getDecor(), getChoice());
  return () => listeners.delete(fn);
}

export { describeDecor };
