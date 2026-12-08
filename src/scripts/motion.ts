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

/** Capítulos ativos: a foto do capítulo abre por máscara e um ramo cresce com a leitura. */
function storyTriggers(animate: boolean): void {
  const story = document.querySelector<HTMLElement>('[data-story]');
  if (!story) return;
  const chapters = story.querySelectorAll<HTMLElement>('[data-chapter]');
  const dots = story.querySelectorAll<HTMLElement>('[data-stage-dot]');
  const frames = Array.from(story.querySelectorAll<HTMLElement>('[data-frame]'));
  let current = 0;

  const show = (index: number) => {
    if (index === current) return;
    const prev = frames[current];
    const next = frames[index];
    current = index;
    frames.forEach((f) => f.classList.toggle('is-active', f === next));
    if (!animate || !next) return;
    const down = frames.indexOf(next) > frames.indexOf(prev);
    gsap.killTweensOf([next, next.firstElementChild]);
    gsap.set(frames, { zIndex: 0 });
    gsap.set(prev, { zIndex: 1, opacity: 1 });
    gsap.fromTo(
      next,
      { zIndex: 2, opacity: 1, clipPath: down ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'expo.inOut' },
    );
    gsap.fromTo(next.firstElementChild, { scale: 1.18 }, { scale: 1, duration: 1.6, ease: 'expo.out' });
  };

  if (animate) gsap.set(frames, { opacity: (i: number) => (i === 0 ? 1 : 0) });

  chapters.forEach((chapter, i) => {
    ScrollTrigger.create({
      trigger: chapter,
      start: 'top 60%',
      end: 'bottom 40%',
      onToggle: (self) => {
        chapter.classList.toggle('is-active', self.isActive);
        if (!self.isActive) return;
        dots.forEach((d, k) => d.classList.toggle('is-active', k === i));
        show(i);
      },
    });
  });

  if (!animate) return;

  gsap.to(story.querySelector('.frame-vine-path'), {
    strokeDashoffset: 0,
    ease: 'none',
    scrollTrigger: { trigger: story.querySelector('.chapters'), start: 'top 60%', end: 'bottom 60%', scrub: 0.6 },
  });
}

function heroIntro(): void {
  const title = document.querySelectorAll('[data-hero-title] .line > span');
  const items = document.querySelectorAll('[data-hero-item]');
  const media = document.querySelector('[data-hero-media]');
  const tl = gsap.timeline({ defaults: { ease: 'expo.out', duration: 1.2 } });
  tl.fromTo(media, { clipPath: 'inset(8% 6% 8% 6%)', scale: 1.15 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.8, ease: 'expo.inOut', clearProps: 'clipPath' })
    .from(title, { yPercent: 110, stagger: 0.12 }, 0.7)
    .from(items, { y: 24, opacity: 0, stagger: 0.08, duration: 1 }, 0.9);

  // Parallax da foto do herói enquanto a página desce.
  gsap.to('.hero-photo', {
    yPercent: -12,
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
  // IntersectionObserver em vez de ScrollTrigger.batch: abrir a página já rolada (recarga,
  // link direto com #) não dispara gatilhos no meio do refresh do ScrollTrigger.
  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((e) => e.isIntersecting || e.boundingClientRect.bottom < 0).map((e) => e.target);
      if (!visible.length) return;
      visible.forEach((el) => io.unobserve(el));
      show(visible);
    },
    { rootMargin: '0px 0px -12% 0px' },
  );
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => io.observe(el));
}

function sceneParallax(): void {
  document.querySelectorAll<HTMLElement>('[data-parallax-photo]').forEach((media) => {
    gsap.fromTo(
      media,
      { yPercent: -6 },
      {
        yPercent: 6,
        ease: 'none',
        scrollTrigger: { trigger: media.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
      },
    );
  });
}

function mapPins(): void {
  const map = document.querySelector('[data-map-svg]');
  if (!map) return;
  gsap.from(map.querySelectorAll('.pin-drop'), {
    y: -28,
    opacity: 0,
    duration: 1.1,
    ease: 'expo.out',
    stagger: 0.07,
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

/** Quebra um título em palavras mascaradas. Devolve a função que restaura o HTML original. */
function splitWords(el: HTMLElement): Cleanup {
  const original = el.innerHTML;
  const label = el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const walk = (node: Node): Node[] => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent ?? '').split(/(\s+)/).map((part) => {
        if (!part.trim()) return document.createTextNode(part);
        const outer = document.createElement('span');
        outer.className = 'split-word';
        const inner = document.createElement('span');
        inner.textContent = part;
        outer.append(inner);
        return outer;
      });
    }
    if (node instanceof HTMLElement) {
      const clone = node.cloneNode(false) as HTMLElement;
      Array.from(node.childNodes).flatMap(walk).forEach((n) => clone.append(n));
      return [clone];
    }
    return [node.cloneNode(true)];
  };
  const nodes = Array.from(el.childNodes).flatMap(walk);
  el.replaceChildren(...nodes);
  el.setAttribute('aria-label', label);
  return () => {
    el.innerHTML = original;
    el.removeAttribute('aria-label');
  };
}

/** Títulos de seção entram palavra por palavra, de baixo para cima. */
function splitHeadings(): Cleanup {
  const restores: Cleanup[] = [];
  document.querySelectorAll<HTMLElement>('h2[data-reveal]').forEach((h2) => {
    h2.removeAttribute('data-reveal');
    restores.push(splitWords(h2), () => h2.setAttribute('data-reveal', ''));
    gsap.from(h2.querySelectorAll('.split-word > span'), {
      yPercent: 110,
      rotate: 3,
      duration: 1.1,
      ease: 'expo.out',
      stagger: 0.045,
      scrollTrigger: { trigger: h2, start: 'top 88%', once: true },
    });
  });
  return () => restores.reverse().forEach((fn) => fn());
}

/** Figuras abrem por máscara (clip-path) com leve zoom de dentro para fora. */
function maskReveals(): void {
  document.querySelectorAll<HTMLElement>('[data-mask]').forEach((figure) => {
    const inner = figure.querySelector(':scope > svg, :scope .viewport, :scope .room-media img');
    const tl = gsap.timeline({ scrollTrigger: { trigger: figure, start: 'top 82%', once: true } });
    tl.fromTo(
      figure,
      { clipPath: 'inset(12% 8% 12% 8% round 28px)' },
      { clipPath: 'inset(0% 0% 0% 0% round 20px)', duration: 1.4, ease: 'expo.inOut' },
    )
      // "none" inline (e não clearProps), senão a regra CSS do estado inicial voltaria a valer.
      .set(figure, { clipPath: 'none' });
    if (inner) tl.from(inner, { scale: 1.12, duration: 1.6, ease: 'expo.out', clearProps: 'transform' }, 0);
  });
}

/** Botões de chamada "magnéticos": seguem levemente o ponteiro (só com mouse). */
function magneticButtons(): Cleanup {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return () => {};
  const offs: Cleanup[] = [];
  document.querySelectorAll<HTMLElement>('.btn-primary, .btn-sand').forEach((btn) => {
    const xTo = gsap.quickTo(btn, 'x', { duration: 0.5, ease: 'power3.out' });
    const yTo = gsap.quickTo(btn, 'y', { duration: 0.5, ease: 'power3.out' });
    const move = (e: PointerEvent) => {
      const r = btn.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.28);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.35);
    };
    const leave = () => {
      xTo(0);
      yTo(0);
    };
    btn.addEventListener('pointermove', move);
    btn.addEventListener('pointerleave', leave);
    offs.push(() => {
      btn.removeEventListener('pointermove', move);
      btn.removeEventListener('pointerleave', leave);
      gsap.set(btn, { clearProps: 'x,y' });
    });
  });
  return () => offs.forEach((fn) => fn());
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
        gsap.set('[data-reveal], [data-mask]', { clearProps: 'all' });
        storyTriggers(false);
        return;
      }

      lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update);
      const raf = (time: number) => lenis?.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);

      const restoreHeadings = splitHeadings();
      const unbindMagnetic = magneticButtons();
      heroIntro();
      maskReveals();
      reveals();
      countUp();
      storyTriggers(true);
      sceneParallax();
      mapPins();
      contactVine();

      return () => {
        unbindMagnetic();
        restoreHeadings();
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
