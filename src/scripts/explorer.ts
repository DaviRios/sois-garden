import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { formatArea } from '../lib/floorplan';
import { ALL_UNITS, FACADE, STATUS_LABEL, floorBand, floorLabel, floorSummary, formatPrice } from '../lib/units';
import { scrollToTarget } from './motion';
import type { TourApi, TourMode } from './tour3d';
import { prefersReducedMotion, type Cleanup } from './types';

const availability = (n: number) => (n === 0 ? 'esgotado' : n === 1 ? '1 disponível' : `${n} disponíveis`);

/**
 * Explorar por andar: fachada com os andares clicáveis, cartão do andar com as unidades
 * e a planta 3D do apartamento (carregada só quando alguém abre uma unidade).
 */
export function initFloorExplorer(): Cleanup {
  const root = document.querySelector<HTMLElement>('[data-tour]');
  if (!root) return () => {};
  const facade = root.querySelector<HTMLElement>('[data-stage-panel="facade"]')!;
  const floorStage = root.querySelector<HTMLElement>('[data-stage-panel="floor"]')!;
  const bands = Array.from(root.querySelectorAll<SVGGElement>('[data-band]'));
  const bandSvg = root.querySelector<SVGSVGElement>('.bands');
  const floorBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-floor]'));
  const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-floor-card]'));
  const tip = root.querySelector<HTMLElement>('[data-tower-tip]');
  const unitTitle = root.querySelector<HTMLElement>('[data-unit-title]');
  const unitMeta = root.querySelector<HTMLElement>('[data-unit-meta]');
  const roomChips = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-tour-spot]'));
  const reduced = prefersReducedMotion();
  const offs: Cleanup[] = [];
  const on = <K extends keyof HTMLElementEventMap>(el: Element, type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
    el.addEventListener(type, fn as EventListener);
    offs.push(() => el.removeEventListener(type, fn as EventListener));
  };

  // ---------- Fachada ----------
  let selected = Number(floorBtns.find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.floor ?? 7);

  const preview = (floor: number | null) => {
    const f = floor ?? selected;
    bands.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.band) === f));
    floorBtns.forEach((b) => b.classList.toggle('is-hover', floor !== null && Number(b.dataset.floor) === floor));
    if (!tip) return;
    const band = floorBand(f);
    tip.style.top = `${((band.y + band.h / 2) / FACADE.height) * 100}%`;
    tip.textContent = `${floorLabel(f)} · ${availability(floorSummary(f).available)}`;
    tip.classList.add('is-on');
  };

  const select = (floor: number) => {
    selected = floor;
    floorBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.floor) === floor)));
    cards.forEach((c) => {
      const show = Number(c.dataset.floorCard) === floor;
      if (show && c.hidden && !reduced) gsap.fromTo(c, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' });
      c.hidden = !show;
    });
    preview(null);
  };

  bands.forEach((b) => {
    const floor = Number(b.dataset.band);
    on(b as unknown as HTMLElement, 'pointerenter', () => preview(floor));
    on(b as unknown as HTMLElement, 'click', () => select(floor));
  });
  if (bandSvg) on(bandSvg as unknown as HTMLElement, 'pointerleave', () => preview(null));
  floorBtns.forEach((b) => {
    const floor = Number(b.dataset.floor);
    on(b, 'click', () => select(floor));
    on(b, 'pointerenter', () => preview(floor));
    on(b, 'pointerleave', () => preview(null));
    on(b, 'focus', () => preview(floor));
  });
  preview(null);

  // ---------- Planta 3D ----------
  let tour: TourApi | null = null;
  let loadingTour: Promise<TourApi | null> | null = null;
  const onMode = (mode: TourMode, spotId?: string) =>
    roomChips.forEach((c) => c.setAttribute('aria-current', String(mode === 'walk' && c.dataset.tourSpot === spotId)));
  const onHover = (spotId: string | null) => roomChips.forEach((c) => c.classList.toggle('is-hover', c.dataset.tourSpot === spotId));

  const ensureTour = () => {
    loadingTour ??= import('./tour3d')
      .then(({ mountTour }) => (tour = mountTour(root, { mode: 'orbit', onMode, onHover })))
      .catch((error) => {
        console.error('Falha ao carregar a planta 3D', error);
        root.querySelector<HTMLElement>('[data-tour-loading]')?.setAttribute('hidden', '');
        root.querySelector<HTMLElement>('[data-tour-fallback]')?.removeAttribute('hidden');
        return null;
      });
    return loadingTour;
  };

  // Baixa o código do 3D quando a seção se aproxima, sem montar nada.
  const prefetch = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      prefetch.disconnect();
      void import('./tour3d').catch(() => {});
    },
    { rootMargin: '600px 0px' },
  );
  prefetch.observe(root);
  offs.push(() => prefetch.disconnect());

  const swap = (from: HTMLElement, to: HTMLElement, focus: HTMLElement | null) => {
    const finish = () => {
      from.hidden = true;
      to.hidden = false;
      root.dataset.stage = to.dataset.stagePanel;
      ScrollTrigger.refresh();
      if (focus) scrollToTarget(focus);
    };
    if (reduced) return finish();
    gsap
      .timeline()
      .to(from, { opacity: 0, y: -12, duration: 0.25, ease: 'power2.in' })
      .add(finish)
      .set(from, { clearProps: 'opacity,transform' })
      .fromTo(to, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', clearProps: 'opacity,transform' });
  };

  const openUnit = (id: string) => {
    const unit = ALL_UNITS.find((u) => u.id === id);
    if (!unit) return;
    if (unitTitle) unitTitle.textContent = `Apto ${unit.id} · ${unit.typology.name}`;
    if (unitMeta) {
      const price = unit.status === 'vendido' ? '' : ` · ${formatPrice(unit.price)}`;
      unitMeta.textContent = `${floorLabel(unit.floor)} · ${formatArea(unit.area)} · ${unit.typology.bedrooms} dorms. (${unit.typology.suites} suíte)${price} · ${STATUS_LABEL[unit.status]}`;
    }
    swap(facade, floorStage, unitTitle);
    void ensureTour().then((api) => api?.setMode('orbit'));
  };

  root.querySelectorAll<HTMLButtonElement>('[data-open-unit]').forEach((b) => on(b, 'click', () => openUnit(b.dataset.openUnit!)));
  root.querySelectorAll<HTMLAnchorElement>('[data-open-plan]').forEach((a) =>
    on(a, 'click', () => document.querySelector<HTMLButtonElement>(`#tab-${a.dataset.openPlan}`)?.click()),
  );

  const back = root.querySelector<HTMLButtonElement>('[data-back-facade]');
  if (back)
    on(back, 'click', () => {
      tour?.setMode('orbit');
      swap(floorStage, facade, floorBtns.find((b) => Number(b.dataset.floor) === selected) ?? null);
    });

  const orbitBtn = root.querySelector<HTMLButtonElement>('[data-tour-orbit]');
  if (orbitBtn) on(orbitBtn, 'click', () => tour?.setMode('orbit'));

  roomChips.forEach((c) => {
    const id = c.dataset.tourSpot!;
    on(c, 'click', () => void ensureTour().then((api) => api?.setMode('walk', id)));
    on(c, 'pointerenter', () => tour?.highlight(id));
    on(c, 'focus', () => tour?.highlight(id));
    on(c, 'pointerleave', () => tour?.highlight(null));
    on(c, 'blur', () => tour?.highlight(null));
  });

  return () => {
    offs.forEach((off) => off());
    tour?.destroy();
  };
}
