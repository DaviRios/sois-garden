import { formatPhone, validateLead, type LeadInput } from '../lib/form';
import type { Cleanup } from './types';

type Bind = (el: EventTarget, type: string, fn: EventListener) => void;

/** Pequeno ajudante que registra listeners e devolve uma limpeza única. */
function listeners(): { on: Bind; off: Cleanup } {
  const list: [EventTarget, string, EventListener][] = [];
  return {
    on: (el, type, fn) => {
      el.addEventListener(type, fn);
      list.push([el, type, fn]);
    },
    off: () => list.forEach(([el, type, fn]) => el.removeEventListener(type, fn)),
  };
}

export function initMenu(): Cleanup {
  const { on, off } = listeners();
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const menu = document.querySelector<HTMLElement>('[data-menu]');
  if (!toggle || !menu) return off;

  const setOpen = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.sr-only')!.textContent = open ? 'Fechar menu' : 'Abrir menu';
    menu.classList.toggle('is-open', open);
  };

  on(toggle, 'click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  on(menu, 'click', (e) => {
    if ((e.target as HTMLElement).closest('a')) setOpen(false);
  });
  on(document, 'keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Escape' && menu.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  return off;
}

export function initFloorPlan(): Cleanup {
  const { on, off } = listeners();
  const root = document.querySelector<HTMLElement>('[data-floorplan]');
  if (!root) return off;

  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-plan-tab]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-plan-panel]'));

  const select = (tab: HTMLButtonElement, focus = false) => {
    tabs.forEach((t) => {
      const active = t === tab;
      t.setAttribute('aria-selected', String(active));
      t.tabIndex = active ? 0 : -1;
    });
    panels.forEach((p) => (p.hidden = p.dataset.planPanel !== tab.dataset.planTab));
    if (focus) tab.focus();
  };

  tabs.forEach((tab, i) => {
    on(tab, 'click', () => select(tab));
    on(tab, 'keydown', (e) => {
      const key = (e as KeyboardEvent).key;
      const next = key === 'ArrowRight' ? i + 1 : key === 'ArrowLeft' ? i - 1 : key === 'Home' ? 0 : key === 'End' ? tabs.length - 1 : null;
      if (next === null) return;
      e.preventDefault();
      select(tabs[(next + tabs.length) % tabs.length], true);
    });
  });

  panels.forEach((panel) => {
    const rooms = panel.querySelectorAll<SVGGElement>('[data-room]');
    const buttons = panel.querySelectorAll<HTMLButtonElement>('[data-room-btn]');
    const highlight = (id: string | null) => {
      rooms.forEach((r) => r.classList.toggle('is-active', r.dataset.room === id));
      buttons.forEach((b) => b.classList.toggle('is-active', b.dataset.roomBtn === id));
    };
    buttons.forEach((b) => {
      const id = b.dataset.roomBtn!;
      on(b, 'mouseenter', () => highlight(id));
      on(b, 'focus', () => highlight(id));
      on(b, 'click', () => highlight(id));
    });
    rooms.forEach((r) => {
      on(r, 'mouseenter', () => highlight(r.dataset.room!));
    });
    on(panel, 'mouseleave', () => highlight(null));
  });

  return off;
}

export function initMap(): Cleanup {
  const { on, off } = listeners();
  const root = document.querySelector<HTMLElement>('[data-location]');
  if (!root) return off;

  const filters = root.querySelectorAll<HTMLButtonElement>('[data-filter]');
  const items = root.querySelectorAll<HTMLLIElement>('[data-place-item]');
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-place-btn]');
  const pins = root.querySelectorAll<SVGGElement>('[data-pin]');
  const route = root.querySelector<SVGLineElement>('[data-route]');
  const detail = root.querySelector<HTMLElement>('[data-place-detail]');
  const hint = detail?.innerHTML ?? '';
  let selected: string | null = null;

  const select = (id: string | null) => {
    selected = id;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.placeBtn === id)));
    pins.forEach((p) => p.classList.toggle('is-active', p.dataset.pin === id));
    const btn = id ? root.querySelector<HTMLButtonElement>(`[data-place-btn="${id}"]`) : null;
    if (!btn || !detail || !route) {
      if (detail) detail.innerHTML = hint;
      route?.setAttribute('x2', route.getAttribute('x1')!);
      route?.setAttribute('y2', route.getAttribute('y1')!);
      return;
    }
    const d = btn.dataset;
    detail.innerHTML = '';
    const cat = document.createElement('span');
    cat.className = 'detail-cat';
    cat.textContent = d.label ?? '';
    const h = document.createElement('h3');
    h.textContent = d.name ?? '';
    const p = document.createElement('p');
    p.textContent = d.description ?? '';
    const walk = document.createElement('p');
    walk.className = 'detail-walk';
    walk.textContent = `${d.minutes} min a pé · ${d.distance}`;
    detail.append(cat, h, p, walk);
    route.setAttribute('x2', d.x!);
    route.setAttribute('y2', d.y!);
  };

  buttons.forEach((b) => on(b, 'click', () => select(selected === b.dataset.placeBtn ? null : b.dataset.placeBtn!)));
  pins.forEach((p) => on(p, 'click', () => select(p.dataset.pin!)));

  filters.forEach((f) =>
    on(f, 'click', () => {
      const cat = f.dataset.filter!;
      filters.forEach((x) => x.setAttribute('aria-pressed', String(x === f)));
      items.forEach((li) => (li.hidden = cat !== 'todos' && li.dataset.category !== cat));
      pins.forEach((p) => p.classList.toggle('is-dimmed', cat !== 'todos' && p.dataset.category !== cat));
      if (selected) {
        const li = root.querySelector<HTMLLIElement>(`[data-place-item="${selected}"]`);
        if (li?.hidden) select(null);
      }
    }),
  );

  return off;
}

export function initHotspots(): Cleanup {
  const { on, off } = listeners();
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-hotspot-btn]'));

  const close = (except?: HTMLButtonElement) =>
    buttons.forEach((b) => {
      if (b === except) return;
      b.setAttribute('aria-expanded', 'false');
      document.getElementById(b.getAttribute('aria-controls')!)!.hidden = true;
    });

  buttons.forEach((b) =>
    on(b, 'click', () => {
      const open = b.getAttribute('aria-expanded') !== 'true';
      close(b);
      b.setAttribute('aria-expanded', String(open));
      document.getElementById(b.getAttribute('aria-controls')!)!.hidden = !open;
    }),
  );
  on(document, 'keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Escape') close();
  });
  on(document, 'click', (e) => {
    if (!(e.target as HTMLElement).closest('[data-hotspot]')) close();
  });
  return off;
}

export function initLeadForm(): Cleanup {
  const { on, off } = listeners();
  const form = document.querySelector<HTMLFormElement>('[data-lead-form]');
  if (!form) return off;
  const phone = form.querySelector<HTMLInputElement>('[data-phone]');
  const status = form.querySelector<HTMLElement>('[data-form-status]');

  if (phone) on(phone, 'input', () => (phone.value = formatPhone(phone.value)));

  on(form, 'submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const input: LeadInput = {
      name: String(data.get('name') ?? ''),
      email: String(data.get('email') ?? ''),
      phone: String(data.get('phone') ?? ''),
      typology: String(data.get('typology') ?? ''),
    };
    const errors = validateLead(input);
    let first: HTMLElement | null = null;
    (Object.keys(input) as (keyof LeadInput)[]).forEach((key) => {
      const field = form.elements.namedItem(key) as HTMLInputElement | null;
      const msg = form.querySelector<HTMLElement>(`[data-error="${key}"]`);
      const error = errors[key] ?? '';
      if (msg) msg.textContent = error;
      field?.setAttribute('aria-invalid', String(Boolean(error)));
      if (error && !first) first = field;
    });
    if (first) {
      (first as HTMLElement).focus();
      if (status) status.textContent = '';
      return;
    }
    form.reset();
    if (status) status.textContent = `Obrigado, ${input.name.trim().split(' ')[0]}! Em breve entraremos em contato.`;
  });
  return off;
}
