import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import type { Cleanup } from './types';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;

function headerOffset(): number {
  const header = document.querySelector<HTMLElement>('[data-header]');
  return (header?.offsetHeight ?? 72) + 12;
}

/** Rola até um alvo, com Lenis quando ativo, e move o foco para ele. */
export function scrollToTarget(target: HTMLElement): void {
  const focusTarget = () => {
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  };
  if (lenis) {
    lenis.scrollTo(target, { offset: -headerOffset(), onComplete: focusTarget });
  } else {
    target.scrollIntoView({ block: 'start' });
    focusTarget();
  }
}

/** Links internos passam pelo Lenis, sem quebrar o histórico nem o foco. */
function bindAnchors(): Cleanup {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute('href')!.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    event.preventDefault();
    history.pushState(null, '', `#${id}`);
    scrollToTarget(target);
  };
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}

/** Barra de progresso em forma de ramo e estado do cabeçalho. Funciona com ou sem movimento. */
function headerProgress(): Cleanup {
  const header = document.querySelector<HTMLElement>('[data-header]');
  if (!header) return () => {};
  const trigger = ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => header.style.setProperty('--progress-offset', String(1 - self.progress)),
  });
  // Rolagem nativa: cobre também a posição restaurada pelo navegador ao recarregar.
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Link do menu da seção visível.
  const links = Array.from(header.querySelectorAll<HTMLAnchorElement>('.nav a'));
  const sectionTriggers = links.map((link) => {
    const section = document.querySelector(link.getAttribute('href')!);
    return ScrollTrigger.create({
      trigger: section as Element,
      start: 'top 45%',
      end: 'bottom 45%',
      onToggle: (self) => {
        if (self.isActive) links.forEach((l) => l.setAttribute('aria-current', String(l === link)));
        else link.setAttribute('aria-current', 'false');
      },
    });
  });

  return () => {
    window.removeEventListener('scroll', onScroll);
    trigger.kill();
    sectionTriggers.forEach((t) => t.kill());
  };
}

/** Capítulos ativos e planta crescendo com a leitura. */
function storyTriggers(animate: boolean): void {
  const story = document.querySelector<HTMLElement>('[data-story]');
  if (!story) return;
  const chapters = story.querySelectorAll<HTMLElement>('[data-chapter]');
  const dots = story.querySelectorAll<HTMLElement>('[data-stage-dot]');

  chapters.forEach((chapter, i) => {
    ScrollTrigger.create({
      trigger: chapter,
      start: 'top 60%',
      end: 'bottom 40%',
      onToggle: (self) => {
        chapter.classList.toggle('is-active', self.isActive);
        if (self.isActive) dots.forEach((d, k) => d.classList.toggle('is-active', k === i));
      },
    });
  });

  if (!animate) return;

  const plant = story.querySelector('[data-plant]');
  if (!plant) return;
  const leaves = plant.querySelectorAll('.leaf');
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: story.querySelector('.chapters'),
      start: 'top 65%',
      end: 'bottom 70%',
      scrub: 0.6,
    },
  });
  tl.from(plant.querySelector('.seed'), { scale: 0, svgOrigin: '150 352', duration: 0.5 })
    .set(plant.querySelectorAll('.root, .stem'), { opacity: 1 })
    .to(plant.querySelector('.root'), { strokeDashoffset: 0, duration: 0.8 })
    .to(plant.querySelector('.stem'), { strokeDashoffset: 0, duration: 1.4 })
    .from(leaves, { scale: 0, transformOrigin: '0px 0px', stagger: 0.25, duration: 0.6 }, '-=0.9')
    .from(plant.querySelector('.flower'), { scale: 0, rotate: -90, transformOrigin: '50% 50%', duration: 0.8 })
    .from(plant.querySelector('.plant-glow'), { opacity: 0, duration: 0.8 }, '<');
}

function heroIntro(): void {
  const title = document.querySelectorAll('[data-hero-title] .line > span');
  const items = document.querySelectorAll('[data-hero-item]');
  const figure = document.querySelector('[data-hero-figure]');
  const tl = gsap.timeline({ defaults: { ease: 'expo.out', duration: 1.2 } });
  tl.from(title, { yPercent: 110, stagger: 0.12 })
    .from(items, { y: 24, opacity: 0, stagger: 0.08, duration: 1 }, 0.25)
    .from(figure, { scale: 0.9, opacity: 0, duration: 1.4 }, 0.1)
    .from('.hero-sun', { attr: { cy: 230 }, duration: 2.2, ease: 'power2.out' }, 0.3);

  // Parallax suave das folhas de fundo e do sol do herói.
  document.querySelectorAll<HTMLElement>('.hero [data-depth]').forEach((layer) => {
    const depth = Number(layer.dataset.depth ?? 0.2);
    gsap.to(layer, {
      yPercent: depth * 60,
      ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    });
  });
  gsap.to(figure, {
    yPercent: -8,
    ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });
}

function countUp(): void {
  document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    const suffix = el.dataset.suffix ?? '';
    const proxy = { v: 0 };
    gsap.to(proxy, {
      v: end,
      duration: 1.8,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
      onUpdate: () => {
        el.textContent = `${Math.round(proxy.v).toLocaleString('pt-BR')}${suffix}`;
      },
    });
  });
}

function reveals(): void {
  const show = (batch: Element[]) =>
    gsap.to(batch, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08, overwrite: true });
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%',
    once: true,
    onEnter: show,
    // Se a página abrir já rolada (recarga, link direto), o que ficou acima aparece ao voltar.
    onEnterBack: show,
    onLeave: show,
  });
}

function sceneParallax(): void {
  document.querySelectorAll<SVGGElement>('[data-parallax]').forEach((layer) => {
    const depth = Number(layer.dataset.parallax ?? 0.1);
    gsap.fromTo(
      layer,
      { y: depth * 160 },
      {
        y: -depth * 160,
        ease: 'none',
        scrollTrigger: { trigger: layer.closest('figure'), start: 'top bottom', end: 'bottom top', scrub: true },
      },
    );
  });
}

function mapPins(): void {
  const map = document.querySelector('[data-map-svg]');
  if (!map) return;
  gsap.from(map.querySelectorAll('.pin-drop'), {
    y: -40,
    opacity: 0,
    duration: 0.9,
    ease: 'bounce.out',
    stagger: 0.08,
    scrollTrigger: { trigger: map, start: 'top 75%', once: true },
  });
}

function contactVine(): void {
  const vine = document.querySelector('[data-contact-vine]');
  if (!vine) return;
  const tl = gsap.timeline({
    scrollTrigger: { trigger: vine.closest('section'), start: 'top 80%', end: 'bottom bottom', scrub: 0.8 },
  });
  tl.fromTo(vine.querySelector('.vine-path'), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none' })
    .from(vine.querySelectorAll('.vine-leaf'), { scale: 0, transformOrigin: '0px 0px', stagger: 0.12, ease: 'back.out(2)' }, 0.1);
}

export function getLenis(): Lenis | null {
  return lenis;
}

export function initMotion(): Cleanup {
  const mm = gsap.matchMedia();
  const unbindAnchors = bindAnchors();
  const unbindHeader = headerProgress();

  mm.add(
    { motion: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' },
    (context) => {
      const { motion } = context.conditions as { motion: boolean; reduce: boolean };
      document.documentElement.classList.toggle('motion-ok', motion);

      if (!motion) {
        // Sem animação de rolagem: só os estados dos capítulos, que não dependem de movimento.
        gsap.set('[data-reveal]', { clearProps: 'all' });
        storyTriggers(false);
        return;
      }

      lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update);
      const raf = (time: number) => lenis?.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);

      heroIntro();
      reveals();
      countUp();
      storyTriggers(true);
      sceneParallax();
      mapPins();
      contactVine();

      return () => {
        gsap.ticker.remove(raf);
        lenis?.destroy();
        lenis = null;
      };
    },
  );

  // Recalcula as posições depois que as fontes carregarem.
  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh);
  window.addEventListener('load', refresh);

  return () => {
    window.removeEventListener('load', refresh);
    unbindAnchors();
    unbindHeader();
    mm.revert();
    ScrollTrigger.getAll().forEach((t) => t.kill());
  };
}
