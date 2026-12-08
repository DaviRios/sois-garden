import { initMotion } from './motion';
import { initSunState } from './sun-state';
import { initSceneLight, initSunControls } from './sun-controls';
import { initFloorPlan, initHotspots, initLeadForm, initMap, initMenu } from './ui';
import type { Cleanup } from './types';

/** Carrega a maquete 3D (Three.js) só quando a seção se aproxima da tela. */
function lazyBuilding(): Cleanup {
  const viewport = document.querySelector<HTMLElement>('[data-building-viewport]');
  if (!viewport) return () => {};
  let dispose: Cleanup | null = null;
  let cancelled = false;

  const io = new IntersectionObserver(
    async ([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      try {
        const { mountBuilding } = await import('./building3d');
        if (!cancelled) dispose = mountBuilding(viewport);
      } catch (error) {
        console.error('Falha ao carregar a maquete 3D', error);
        viewport.querySelector<HTMLElement>('[data-building-loading]')?.setAttribute('hidden', '');
        viewport.querySelector<HTMLElement>('[data-building-fallback]')?.removeAttribute('hidden');
      }
    },
    { rootMargin: '400px 0px' },
  );
  io.observe(viewport);

  return () => {
    cancelled = true;
    io.disconnect();
    dispose?.();
  };
}

export function initApp(): void {
  const cleanups: Cleanup[] = [
    initSunState(),
    initMenu(),
    initSunControls(),
    initSceneLight(),
    initFloorPlan(),
    initMap(),
    initHotspots(),
    initLeadForm(),
    initMotion(),
    lazyBuilding(),
  ];

  const teardown = (event: PageTransitionEvent) => {
    if (event.persisted) return; // a página pode voltar do cache; mantém tudo vivo
    cleanups.splice(0).reverse().forEach((fn) => fn());
    window.removeEventListener('pagehide', teardown);
  };
  window.addEventListener('pagehide', teardown);
}
