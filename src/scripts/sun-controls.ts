import gsap from 'gsap';
import { cardinal, dayOfYear, daylight, formatHour, hourOf, periodLabel } from '../lib/sun';
import { getSun, onSun, setSun } from './sun-state';
import type { Cleanup } from './types';

function nearestSeason(day: number, seasons: number[]): number {
  const dist = (a: number, b: number) => Math.min(Math.abs(a - b), 365 - Math.abs(a - b));
  return seasons.reduce((best, s) => (dist(day, s) < dist(day, best) ? s : best), seasons[0]);
}

export function initSunControls(): Cleanup {
  const root = document.querySelector<HTMLElement>('[data-sun-study]');
  if (!root) return () => {};

  const range = root.querySelector<HTMLInputElement>('[data-sun-hour]')!;
  const clock = root.querySelector<HTMLElement>('[data-sun-clock]')!;
  const period = root.querySelector<HTMLElement>('[data-sun-period]')!;
  const alt = root.querySelector<HTMLElement>('[data-sun-alt]')!;
  const dir = root.querySelector<HTMLElement>('[data-sun-dir]')!;
  const rise = root.querySelector<HTMLElement>('[data-sun-rise]')!;
  const set = root.querySelector<HTMLElement>('[data-sun-set]')!;
  const live = root.querySelector<HTMLElement>('[data-sun-live]')!;
  const play = root.querySelector<HTMLButtonElement>('[data-sun-play]')!;
  const playLabel = root.querySelector<HTMLElement>('[data-play-label]')!;
  const now = root.querySelector<HTMLButtonElement>('[data-sun-now]')!;
  const seasonBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-season]'));
  const seasonDays = seasonBtns.map((b) => Number(b.dataset.season));
  const balconyTime = document.querySelector<HTMLElement>('[data-balcony-time]');
  let tween: gsap.core.Tween | null = null;

  const markSeason = (day: number) => {
    const s = nearestSeason(day, seasonDays);
    seasonBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.season) === s)));
  };

  const unsubscribe = onSun((state) => {
    const time = formatHour(state.hour);
    const label = periodLabel(state.hour, state.day);
    clock.textContent = time;
    period.textContent = label;
    if (document.activeElement !== range) range.value = String(state.hour);
    range.setAttribute('aria-valuetext', `${time}, ${label}`);
    alt.textContent = state.position.altitude > 0 ? `${Math.round(state.position.altitude)}°` : 'Abaixo do horizonte';
    dir.textContent = cardinal(state.position.azimuth);
    const dl = daylight(state.day);
    rise.textContent = formatHour(dl.sunrise);
    set.textContent = formatHour(dl.sunset);
    if (balconyTime) balconyTime.textContent = time;
  });

  const announce = () => {
    const s = getSun();
    live.textContent = `${formatHour(s.hour)}, ${periodLabel(s.hour, s.day)}. Sol a ${cardinal(s.position.azimuth).toLowerCase()}.`;
  };

  const stop = () => {
    tween?.kill();
    tween = null;
    play.setAttribute('aria-pressed', 'false');
    playLabel.textContent = 'Animar o dia';
  };

  const onInput = () => {
    stop();
    setSun({ hour: Number(range.value) });
  };
  const onChange = () => announce();

  const onPlay = () => {
    if (tween) return stop();
    const { day, hour } = getSun();
    const dl = daylight(day);
    const from = hour >= dl.sunset || hour < dl.sunrise - 1 ? dl.sunrise - 1 : hour;
    const proxy = { h: from };
    play.setAttribute('aria-pressed', 'true');
    playLabel.textContent = 'Pausar';
    tween = gsap.to(proxy, {
      h: dl.sunset + 1,
      duration: Math.max(2, (dl.sunset + 1 - from) * 0.8),
      ease: 'none',
      onUpdate: () => setSun({ hour: proxy.h }),
      onComplete: () => {
        stop();
        announce();
      },
    });
  };

  const onNow = () => {
    stop();
    const d = new Date();
    setSun({ hour: hourOf(d), day: dayOfYear(d) });
    markSeason(dayOfYear(d));
    announce();
  };

  const onSeason = (e: Event) => {
    const btn = e.currentTarget as HTMLButtonElement;
    seasonBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    setSun({ day: Number(btn.dataset.season) });
    announce();
  };

  range.addEventListener('input', onInput);
  range.addEventListener('change', onChange);
  play.addEventListener('click', onPlay);
  now.addEventListener('click', onNow);
  seasonBtns.forEach((b) => b.addEventListener('click', onSeason));
  markSeason(getSun().day);

  return () => {
    stop();
    unsubscribe();
    range.removeEventListener('input', onInput);
    range.removeEventListener('change', onChange);
    play.removeEventListener('click', onPlay);
    now.removeEventListener('click', onNow);
    seasonBtns.forEach((b) => b.removeEventListener('click', onSeason));
  };
}

/** Brilho do sol na vista da varanda e luz na sala, ligados ao estudo solar. */
export function initSceneLight(): Cleanup {
  const scene = document.querySelector<HTMLElement>('[data-scene]');
  const glow = document.querySelector<HTMLElement>('[data-scene-sun]');
  const patch = document.querySelector<HTMLElement>('[data-sunpatch]');
  const sunNote = document.querySelector<HTMLElement>('[data-balcony-sun]');

  return onSun(({ position, intensity }) => {
    // A varanda e a janela olham para o norte; delta é o desvio do sol em relação ao norte.
    const delta = ((position.azimuth + 180) % 360) - 180;
    const visible = Math.abs(delta) < 85 && position.altitude > -4;

    if (sunNote) {
      sunNote.textContent =
        position.altitude <= -4
          ? 'Noite: as luzes da cidade acendem.'
          : visible
            ? 'Sol à vista, sobre o parque.'
            : `Sol a ${cardinal(position.azimuth).toLowerCase()}, fora do campo de visão da varanda.`;
    }

    if (scene && glow) {
      const x = 50 + (delta / 75) * 50;
      const y = 62 - Math.min(Math.max(position.altitude, -4), 70) * 0.85;
      scene.style.setProperty('--sun-x', `${x.toFixed(1)}%`);
      scene.style.setProperty('--sun-y', `${y.toFixed(1)}%`);
      // Mais forte perto do horizonte (luz dourada), mais discreto com o sol alto.
      const golden = position.altitude < 20 ? 1 : 0.55;
      glow.style.opacity = visible ? String(Math.min(1, golden * (0.4 + intensity))) : '0';
    }

    if (patch) {
      const direct = Math.abs(delta) < 90;
      const strength = position.altitude <= 0 ? 0 : direct ? 1 : 0.3;
      patch.style.setProperty('--patch-x', `${(60 - delta * 0.35).toFixed(1)}%`);
      patch.style.setProperty('--patch-angle', `${(180 + delta).toFixed(0)}deg`);
      patch.style.opacity = String(Math.min(1, intensity * strength * 1.3));
    }
  });
}
