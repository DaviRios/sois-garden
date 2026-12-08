import gsap from 'gsap';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Option, ResolvedDecor } from '../lib/decor';
import { PHOTOS, photoUrl } from '../lib/photos';
import { mixHex, sunVector } from '../lib/sun';
import {
  CEILING,
  EYE_HEIGHT,
  FURNITURE,
  SPOTS,
  WALLS,
  ZONES,
  headingVector,
  resolveMove,
  zoneAt,
  type Furniture,
  type Point,
} from '../lib/tour';
import { onDecor } from './decor-state';
import { onSun } from './sun-state';
import { prefersReducedMotion, type Cleanup } from './types';

const DEG = Math.PI / 180;
const WALK_SPEED = 1.4; // m/s
const TURN_SPEED = 80; // graus/s
const WALL_T = 0.12;

/** Gerador determinístico para texturas e variações. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function shade(hex: string, amount: number): string {
  return amount >= 0 ? mixHex(hex, '#ffffff', amount) : mixHex(hex, '#000000', -amount);
}

/** Textura de piso desenhada em canvas: tábuas de madeira ou cimento queimado. */
function drawFloor(canvas: HTMLCanvasElement, option: Option): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const size = canvas.width;
  const rand = seeded(option.id.length * 97 + 13);
  if (option.id === 'cimento') {
    ctx.fillStyle = option.color;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + rand() * 0.05})`;
      const r = 2 + rand() * 18;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const rows = 8;
  const h = size / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rand() * size * 0.5;
    while (x < size) {
      const len = size * (0.35 + rand() * 0.45);
      ctx.fillStyle = shade(option.color, (rand() - 0.5) * 0.18);
      ctx.fillRect(x, r * h, len, h);
      // Veios da madeira
      ctx.strokeStyle = `rgba(0,0,0,${0.05 + rand() * 0.05})`;
      ctx.lineWidth = 1;
      for (let v = 0; v < 4; v++) {
        const y = r * h + rand() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + len * 0.3, y + (rand() - 0.5) * 6, x + len * 0.6, y + (rand() - 0.5) * 6, x + len, y);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + len - 1, r * h, 1.5, h);
      x += len;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(0, r * h, size, 1.5);
  }
}

function drawTiles(canvas: HTMLCanvasElement, color: string, grout: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const n = 4;
  const s = canvas.width / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      ctx.fillStyle = shade(color, ((i * 7 + j * 3) % 5) * 0.01);
      ctx.fillRect(i * s, j * s, s, s);
    }
  }
  ctx.strokeStyle = grout;
  ctx.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s, 0);
    ctx.lineTo(i * s, canvas.height);
    ctx.moveTo(0, i * s);
    ctx.lineTo(canvas.width, i * s);
    ctx.stroke();
  }
}

/** Quadro abstrato gerado com as cores da decoração. */
function drawArt(canvas: HTMLCanvasElement, decor: ResolvedDecor): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 0, w, h);
  const rand = seeded(decor.id.length * 31);
  const colors = [decor.accent, decor.fabric.color, decor.wood, '#25332d'];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, 30 + rand() * 90, 30 + rand() * 70, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

interface Mats {
  floor: THREE.MeshStandardMaterial;
  deck: THREE.MeshStandardMaterial;
  tile: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  fabric: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  rug: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  leafDark: THREE.MeshStandardMaterial;
  pot: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  frame: THREE.MeshStandardMaterial;
  bulb: THREE.MeshStandardMaterial;
  mirror: THREE.MeshStandardMaterial;
  art: THREE.MeshStandardMaterial;
  outside: THREE.MeshBasicMaterial;
}

export function mountTour(root: HTMLElement): Cleanup {
  const viewport = root.querySelector<HTMLElement>('[data-tour-viewport]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-tour-canvas]')!;
  const loading = root.querySelector<HTMLElement>('[data-tour-loading]');
  const fallback = root.querySelector<HTMLElement>('[data-tour-fallback]');
  const roomLabel = root.querySelector<HTMLElement>('[data-tour-room]');
  const fader = root.querySelector<HTMLElement>('[data-tour-fade]');
  const reduced = prefersReducedMotion();

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    if (loading) loading.hidden = true;
    if (fallback) fallback.hidden = false;
    canvas.hidden = true;
    return () => {};
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9fbfae');
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.35;

  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
  camera.rotation.order = 'YXZ';

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(o: T): T => {
    disposables.push(o);
    return o;
  };
  const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
    track(new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra }));

  // Texturas de canvas (piso, azulejo, quadro).
  const makeCanvasTexture = (size: number, repeat: [number, number]) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const tex = track(new THREE.CanvasTexture(c));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...repeat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return { canvas: c, tex };
  };
  const floorTex = makeCanvasTexture(1024, [3, 3]);
  const deckTex = makeCanvasTexture(512, [4, 2]);
  const tileTex = makeCanvasTexture(256, [3, 3]);
  const artTex = makeCanvasTexture(512, [1, 1]);
  drawFloor(deckTex.canvas, { id: 'deck', label: 'Deck', color: '#8d6a4c' });
  deckTex.tex.needsUpdate = true;
  drawTiles(tileTex.canvas, '#e9e6e0', '#c9c4ba');
  tileTex.tex.needsUpdate = true;

  const m: Mats = {
    floor: std('#ffffff', { map: floorTex.tex, roughness: 0.55 }),
    deck: std('#ffffff', { map: deckTex.tex, roughness: 0.85 }),
    tile: std('#ffffff', { map: tileTex.tex, roughness: 0.3 }),
    wall: std('#f1ede4', { roughness: 0.92 }),
    ceiling: std('#f7f5f0', { roughness: 0.95 }),
    fabric: std('#d9d0c1', { roughness: 0.95 }),
    wood: std('#c9a27c', { roughness: 0.6 }),
    metal: std('#2b2b2b', { roughness: 0.35, metalness: 0.7 }),
    rug: std('#e8e0d0', { roughness: 1 }),
    accent: std('#92b5a0', { roughness: 0.7 }),
    white: std('#f4f2ee', { roughness: 0.4 }),
    stone: std('#e7e3dc', { roughness: 0.25 }),
    leaf: std('#3f6b45', { roughness: 0.75, side: THREE.DoubleSide }),
    leafDark: std('#2c5134', { roughness: 0.75, side: THREE.DoubleSide }),
    pot: std('#b8663f', { roughness: 0.85 }),
    glass: track(
      new THREE.MeshPhysicalMaterial({
        color: '#dfe9e6',
        roughness: 0.02,
        metalness: 0,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    ),
    frame: std('#2a2c2b', { roughness: 0.4, metalness: 0.6 }),
    bulb: std('#fff3dc', { emissive: new THREE.Color('#ffd6a0'), emissiveIntensity: 0 }),
    mirror: std('#c9d1d0', { roughness: 0.02, metalness: 1 }),
    art: std('#ffffff', { map: artTex.tex, roughness: 0.9 }),
    outside: track(new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.BackSide, fog: false })),
  };

  const geoBox = (w: number, h: number, d: number) => track(new THREE.BoxGeometry(w, h, d));
  const geoRound = (w: number, h: number, d: number, r = 0.04) =>
    track(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)));
  const geoCyl = (rt: number, rb: number, h: number, seg = 20) => track(new THREE.CylinderGeometry(rt, rb, h, seg));

  const mesh = (g: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, cast = true) => {
    const me = new THREE.Mesh(g, mat);
    me.position.set(x, y, z);
    me.castShadow = cast;
    me.receiveShadow = true;
    return me;
  };

  const floorMeshes: THREE.Mesh[] = [];

  // Pisos e tetos por zona.
  for (const z of ZONES) {
    const mat = z.floor === 'deck' ? m.deck : z.floor === 'tile' ? m.tile : m.floor;
    const plane = track(new THREE.PlaneGeometry(z.w, z.d));
    const floor = new THREE.Mesh(plane, mat);
    floor.rotation.x = -Math.PI / 2;
    // O banheiro fica um milímetro acima para não brigar com o piso da suíte.
    floor.position.set(z.x + z.w / 2, z.floor === 'tile' ? 0.002 : 0, z.z + z.d / 2);
    floor.receiveShadow = true;
    floor.userData.walkable = true;
    scene.add(floor);
    floorMeshes.push(floor);
    if (z.floor !== 'tile') {
      const ceil = new THREE.Mesh(plane, m.ceiling);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(z.x + z.w / 2, CEILING, z.z + z.d / 2);
      ceil.castShadow = true;
      ceil.receiveShadow = true;
      scene.add(ceil);
    }
  }
  // Laje sobre o apartamento inteiro (bloqueia o sol de cima).
  const slab = mesh(geoBox(10.6, 0.25, 8.6), m.ceiling, 5, CEILING + 0.13, 4);
  scene.add(slab);
  // Laje de piso vista de fora (borda da varanda).
  scene.add(mesh(geoBox(6.2, 0.25, 0.2), m.ceiling, 3, -0.125, -0.1, false));

  // Paredes, vidros e guarda-corpo.
  for (const w of WALLS) {
    const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
    const cx = (w.x1 + w.x2) / 2;
    const cz = (w.z1 + w.z2) / 2;
    const angle = Math.atan2(w.z2 - w.z1, w.x2 - w.x1);
    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    group.rotation.y = -angle;
    if (w.kind === 'wall') {
      group.add(mesh(geoBox(len + WALL_T, CEILING, WALL_T), m.wall, 0, CEILING / 2, 0));
      // Rodapé
      group.add(mesh(geoBox(len + WALL_T + 0.02, 0.08, WALL_T + 0.02), m.white, 0, 0.04, 0, false));
    } else if (w.kind === 'glass') {
      const pane = new THREE.Mesh(geoBox(len, CEILING - 0.1, 0.02), m.glass);
      pane.position.y = (CEILING - 0.1) / 2 + 0.05;
      group.add(pane);
      group.add(mesh(geoBox(len, 0.06, 0.08), m.frame, 0, 0.03, 0));
      group.add(mesh(geoBox(len, 0.08, 0.08), m.frame, 0, CEILING - 0.04, 0));
      const mullions = Math.max(1, Math.round(len / 1.2));
      for (let i = 0; i <= mullions; i++) {
        group.add(mesh(geoBox(0.05, CEILING, 0.08), m.frame, -len / 2 + (len * i) / mullions, CEILING / 2, 0));
      }
    } else {
      const pane = new THREE.Mesh(geoBox(len, 1.05, 0.02), m.glass);
      pane.position.y = 0.55;
      group.add(pane);
      group.add(mesh(geoBox(len, 0.05, 0.08), m.wood, 0, 1.1, 0));
    }
    scene.add(group);
  }

  // Vergas acima das portas.
  const lintels: [number, number, number, number][] = [
    [6, 3, 6, 4],
    [8, 6, 8, 7],
    [2, 2, 4, 2],
  ];
  for (const [x1, z1, x2, z2] of lintels) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const l = mesh(geoBox(len, CEILING - 2.15, WALL_T), x1 === x2 ? m.wall : m.frame, (x1 + x2) / 2, (CEILING + 2.15) / 2, (z1 + z2) / 2);
    l.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    scene.add(l);
  }

  // Céu: cúpula com o degradê do horário escolhido no estudo solar.
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 4;
  skyCanvas.height = 256;
  const skyTex = track(new THREE.CanvasTexture(skyCanvas));
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyMat = track(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }));
  const skyDome = new THREE.Mesh(track(new THREE.SphereGeometry(120, 32, 16)), skyMat);
  skyDome.position.set(5, 0, 4);
  skyDome.renderOrder = -2;
  scene.add(skyDome);
  const paintSky = (top: string, bottom: string) => {
    const ctx = skyCanvas.getContext('2d');
    if (!ctx) return;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(0.5, bottom);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    skyTex.needsUpdate = true;
  };

  // Vista real pelas janelas: foto do parque num cilindro ao redor do apartamento,
  // sem esticar, com a linha dos prédios um pouco abaixo dos olhos (8º andar).
  // O céu da foto se dissolve no céu do horário.
  const ARC = 3.4;
  const RADIUS = 50;
  const fadeCanvas = document.createElement('canvas');
  fadeCanvas.width = 4;
  fadeCanvas.height = 256;
  const fctx = fadeCanvas.getContext('2d');
  if (fctx) {
    const g = fctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.45, '#000');
    g.addColorStop(0.535, '#fff');
    fctx.fillStyle = g;
    fctx.fillRect(0, 0, 4, 256);
  }
  m.outside.alphaMap = track(new THREE.CanvasTexture(fadeCanvas));
  m.outside.transparent = true;
  const outsideGeo = track(new THREE.CylinderGeometry(RADIUS, RADIUS, (RADIUS * ARC) / 1.5, 64, 1, true, Math.PI - ARC / 2, ARC));
  const outside = new THREE.Mesh(outsideGeo, m.outside);
  outside.position.set(5, EYE_HEIGHT + 2, 4);
  outside.renderOrder = -1;
  scene.add(outside);
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  loader.load(photoUrl(PHOTOS.outside, 2560, 80), (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.x = -1; // o cilindro é visto por dentro
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    m.outside.map = track(tex);
    m.outside.needsUpdate = true;
  });

  // ---------- Móveis ----------
  const lampLights: THREE.PointLight[] = [];
  const plantGroups: THREE.Group[] = [];

  const leafGeo = track(new THREE.SphereGeometry(1, 10, 8));
  const addPlant = (g: THREE.Group, size: number) => {
    g.add(mesh(geoCyl(0.17 * size, 0.13 * size, 0.38 * size), m.pot, 0, 0.19 * size, 0));
    const rand = seeded(Math.round(size * 1000) + plantGroups.length * 17);
    const leaves = 9;
    for (let i = 0; i < leaves; i++) {
      const leaf = new THREE.Mesh(leafGeo, i % 2 ? m.leaf : m.leafDark);
      const a = (i / leaves) * Math.PI * 2 + rand();
      const tilt = 0.5 + rand() * 0.6;
      leaf.scale.set(0.05 * size, 0.32 * size, 0.13 * size);
      leaf.position.set(Math.cos(a) * 0.14 * size, (0.55 + rand() * 0.45) * size, Math.sin(a) * 0.14 * size);
      leaf.rotation.set(Math.sin(a) * tilt, -a, Math.cos(a) * tilt);
      leaf.castShadow = true;
      g.add(leaf);
    }
  };

  const addLamp = (g: THREE.Group, y: number, intensity: number) => {
    const light = new THREE.PointLight('#ffd6a0', 0, 7, 1.6);
    light.position.set(0, y, 0);
    light.userData.max = intensity;
    g.add(light);
    lampLights.push(light);
  };

  const legs = (g: THREE.Group, w: number, d: number, h: number, inset = 0.06, r = 0.018) => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        g.add(mesh(geoCyl(r, r, h, 8), m.metal, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset)));
      }
    }
  };

  const build = (it: Furniture): THREE.Group => {
    const g = new THREE.Group();
    const rotated = it.facing === 90 || it.facing === 270;
    const W = rotated ? it.d : it.w; // largura local (eixo X)
    const D = rotated ? it.w : it.d; // profundidade local (eixo Z, frente em -Z)
    switch (it.type) {
      case 'sofa': {
        legs(g, W - 0.1, D - 0.1, 0.12, 0.05, 0.02);
        g.add(mesh(geoRound(W, 0.3, D, 0.05), m.fabric, 0, 0.27, 0));
        g.add(mesh(geoRound(W, 0.5, 0.22, 0.06), m.fabric, 0, 0.62, D / 2 - 0.11));
        g.add(mesh(geoRound(0.2, 0.32, D, 0.06), m.fabric, -W / 2 + 0.1, 0.55, 0));
        g.add(mesh(geoRound(0.2, 0.32, D, 0.06), m.fabric, W / 2 - 0.1, 0.55, 0));
        const seats = 3;
        const sw = (W - 0.44) / seats;
        for (let i = 0; i < seats; i++) {
          g.add(mesh(geoRound(sw - 0.02, 0.14, D - 0.3, 0.05), m.fabric, -W / 2 + 0.22 + sw / 2 + i * sw, 0.48, -0.08));
        }
        g.add(mesh(geoRound(0.42, 0.36, 0.12, 0.05), m.accent, -W / 2 + 0.5, 0.7, D / 2 - 0.28));
        g.add(mesh(geoRound(0.42, 0.36, 0.12, 0.05), m.rug, W / 2 - 0.5, 0.7, D / 2 - 0.28));
        break;
      }
      case 'armchair': {
        legs(g, W - 0.1, D - 0.1, 0.14, 0.05, 0.02);
        g.add(mesh(geoRound(W, 0.28, D, 0.05), m.fabric, 0, 0.28, 0));
        g.add(mesh(geoRound(W, 0.5, 0.18, 0.06), m.fabric, 0, 0.62, D / 2 - 0.09));
        g.add(mesh(geoRound(0.14, 0.26, D, 0.05), m.fabric, -W / 2 + 0.07, 0.52, 0));
        g.add(mesh(geoRound(0.14, 0.26, D, 0.05), m.fabric, W / 2 - 0.07, 0.52, 0));
        break;
      }
      case 'coffeeTable':
        g.add(mesh(geoRound(W, 0.05, D, 0.02), m.wood, 0, 0.4, 0));
        g.add(mesh(geoBox(W - 0.1, 0.03, D - 0.1), m.wood, 0, 0.12, 0));
        legs(g, W, D, 0.4, 0.05, 0.015);
        g.add(mesh(geoCyl(0.08, 0.06, 0.12), m.accent, W / 2 - 0.25, 0.48, 0));
        break;
      case 'rug': {
        const r = mesh(geoBox(W, 0.012, D), m.rug, 0, 0.006, 0, false);
        g.add(r);
        break;
      }
      case 'diningTable':
        g.add(mesh(geoRound(W, 0.05, D, 0.02), m.wood, 0, 0.75, 0));
        legs(g, W, D, 0.75, 0.08, 0.025);
        g.add(mesh(geoCyl(0.07, 0.09, 0.22), m.white, 0.2, 0.88, 0));
        break;
      case 'chair':
        g.add(mesh(geoRound(W, 0.05, D, 0.02), m.wood, 0, 0.46, 0));
        g.add(mesh(geoRound(W, 0.38, 0.04, 0.02), m.wood, 0, 0.7, D / 2 - 0.02));
        legs(g, W, D, 0.46, 0.04, 0.014);
        g.add(mesh(geoRound(W - 0.06, 0.04, D - 0.08, 0.02), m.fabric, 0, 0.5, -0.02));
        break;
      case 'counter':
        g.add(mesh(geoBox(W, 0.84, D), m.wood, 0, 0.44, 0));
        g.add(mesh(geoBox(W + 0.02, 0.04, D + 0.02), m.stone, 0, 0.88, 0));
        g.add(mesh(geoBox(0.6, 0.02, 0.4), m.metal, -W / 4, 0.9, -0.02, false));
        g.add(mesh(geoBox(W, 0.7, 0.35), m.wood, 0, 1.9, D / 2 - 0.175));
        g.add(mesh(geoBox(W, 0.02, 0.3), m.bulb, 0, 1.54, D / 2 - 0.2, false));
        break;
      case 'island':
        g.add(mesh(geoBox(W - 0.1, 0.86, D - 0.15), m.wood, 0, 0.43, 0.05));
        g.add(mesh(geoBox(W, 0.05, D), m.stone, 0, 0.885, 0));
        break;
      case 'stool':
        g.add(mesh(geoCyl(0.18, 0.18, 0.05), m.wood, 0, 0.66, 0));
        g.add(mesh(geoCyl(0.02, 0.02, 0.64, 8), m.metal, 0, 0.32, 0));
        g.add(mesh(geoCyl(0.16, 0.16, 0.015), m.metal, 0, 0.01, 0));
        break;
      case 'pendant': {
        const drop = 0.75;
        g.add(mesh(geoCyl(0.004, 0.004, drop, 6), m.metal, 0, CEILING - drop / 2, 0, false));
        const shadeMesh = mesh(track(new THREE.ConeGeometry(0.2, 0.22, 24, 1, true)), m.metal, 0, CEILING - drop - 0.05, 0, false);
        (shadeMesh.material as THREE.Material).side = THREE.DoubleSide;
        g.add(shadeMesh);
        g.add(mesh(track(new THREE.SphereGeometry(0.05, 12, 10)), m.bulb, 0, CEILING - drop - 0.12, 0, false));
        addLamp(g, CEILING - drop - 0.2, 4);
        break;
      }
      case 'floorLamp':
        g.add(mesh(geoCyl(0.14, 0.14, 0.02), m.metal, 0, 0.01, 0));
        g.add(mesh(geoCyl(0.012, 0.012, 1.4, 8), m.metal, 0, 0.7, 0));
        g.add(mesh(geoCyl(0.16, 0.2, 0.28, 24), m.bulb, 0, 1.5, 0, false));
        addLamp(g, 1.45, 2.5);
        break;
      case 'plant':
        addPlant(g, 1.15);
        plantGroups.push(g);
        break;
      case 'bed': {
        g.add(mesh(geoRound(W, 0.28, D, 0.03), m.wood, 0, 0.18, 0));
        g.add(mesh(geoRound(W - 0.06, 0.22, D - 0.1, 0.06), m.white, 0, 0.42, -0.02));
        g.add(mesh(geoRound(W, 0.08, D * 0.62, 0.04), m.fabric, 0, 0.56, -D * 0.19));
        g.add(mesh(geoRound(0.62, 0.14, 0.4, 0.06), m.white, -W / 4, 0.6, D / 2 - 0.32));
        g.add(mesh(geoRound(0.62, 0.14, 0.4, 0.06), m.white, W / 4, 0.6, D / 2 - 0.32));
        g.add(mesh(geoRound(W + 0.1, 1.0, 0.08, 0.03), m.fabric, 0, 0.7, D / 2 + 0.02));
        break;
      }
      case 'nightstand':
        g.add(mesh(geoRound(W, 0.5, D, 0.02), m.wood, 0, 0.25, 0));
        g.add(mesh(geoCyl(0.05, 0.07, 0.25), m.metal, 0, 0.62, 0));
        g.add(mesh(geoCyl(0.1, 0.12, 0.14, 20), m.bulb, 0, 0.8, 0, false));
        addLamp(g, 0.8, 1.2);
        break;
      case 'wardrobe':
        g.add(mesh(geoBox(W, 2.4, D), m.wood, 0, 1.2, 0));
        for (let i = 1; i < 4; i++) g.add(mesh(geoBox(0.008, 2.3, 0.01), m.metal, -W / 2 + (W * i) / 4, 1.2, -D / 2 - 0.005, false));
        for (let i = 0; i < 4; i++) g.add(mesh(geoBox(0.02, 0.4, 0.03), m.metal, -W / 2 + (W * (i + 0.5)) / 4 + 0.3, 1.1, -D / 2 - 0.02, false));
        break;
      case 'outdoorChair':
        g.add(mesh(geoRound(W, 0.4, D, 0.08), m.wood, 0, 0.2, 0));
        g.add(mesh(geoRound(W - 0.1, 0.12, D - 0.12, 0.05), m.fabric, 0, 0.45, 0));
        g.add(mesh(geoRound(W, 0.45, 0.12, 0.05), m.wood, 0, 0.6, D / 2 - 0.06));
        break;
      case 'sideTable':
        g.add(mesh(geoCyl(W / 2, W / 2, 0.04, 28), m.wood, 0, 0.48, 0));
        g.add(mesh(geoCyl(0.03, 0.05, 0.46, 10), m.metal, 0, 0.23, 0));
        break;
      case 'planter': {
        g.add(mesh(geoBox(W, 0.45, D), m.frame, 0, 0.225, 0));
        const rand = seeded(5);
        for (let i = 0; i < 8; i++) {
          const b = mesh(leafGeo, i % 2 ? m.leaf : m.leafDark, -W / 2 + 0.2 + (i * (W - 0.4)) / 7, 0.55 + rand() * 0.1, 0);
          b.scale.set(0.2 + rand() * 0.1, 0.2 + rand() * 0.15, 0.18);
          g.add(b);
        }
        break;
      }
      case 'vanity':
        g.add(mesh(geoBox(W, 0.4, D), m.wood, 0, 0.6, 0));
        g.add(mesh(geoBox(W + 0.02, 0.03, D + 0.02), m.stone, 0, 0.815, 0));
        g.add(mesh(geoCyl(0.2, 0.16, 0.12, 24), m.white, 0, 0.88, -0.02));
        g.add(mesh(geoBox(W - 0.1, 0.8, 0.02), m.mirror, 0, 1.45, D / 2 - 0.01, false));
        break;
      case 'shower': {
        g.add(mesh(geoBox(W, 0.04, D), m.stone, 0, 0.02, 0, false));
        const p1 = new THREE.Mesh(geoBox(0.01, 2.0, D), m.glass);
        p1.position.set(-W / 2, 1.0, 0);
        g.add(p1);
        g.add(mesh(geoCyl(0.1, 0.1, 0.02), m.metal, 0, 2.15, 0, false));
        break;
      }
      case 'toilet':
        g.add(mesh(geoRound(0.38, 0.4, 0.55, 0.12), m.white, 0, 0.2, -0.05));
        g.add(mesh(geoRound(0.4, 0.35, 0.16, 0.05), m.white, 0, 0.55, D / 2 - 0.05));
        break;
      case 'art': {
        const frame = mesh(geoBox(1.04, 0.74, 0.03), m.frame, 0, 1.5, 0, false);
        const pic = new THREE.Mesh(track(new THREE.PlaneGeometry(0.96, 0.66)), m.art);
        pic.position.set(0, 1.5, -0.02);
        pic.rotation.y = Math.PI;
        g.add(frame, pic);
        break;
      }
    }
    g.position.set(it.x + it.w / 2, 0, it.z + it.d / 2);
    g.rotation.y = -it.facing * DEG;
    // Quadro: encosta na parede de trás.
    if (it.type === 'art') g.rotation.y = -it.facing * DEG + Math.PI;
    return g;
  };

  for (const it of FURNITURE) scene.add(build(it));

  // ---------- Luzes ----------
  const hemi = new THREE.HemisphereLight('#e8f0ea', '#8a7a68', 0.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e5', 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 80 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.target.position.set(5, 0, 4);
  scene.add(sun, sun.target);

  // ---------- Decoração ----------
  let lampColor = '#ffd6a0';
  const tweenColor = (mat: THREE.MeshStandardMaterial, hex: string) => {
    const target = new THREE.Color(hex);
    if (reduced) {
      mat.color.copy(target);
      return;
    }
    gsap.to(mat.color, { r: target.r, g: target.g, b: target.b, duration: 0.6, ease: 'power2.out' });
  };
  let lastFloor = '';
  const unDecor = onDecor((decor) => {
    tweenColor(m.wall, decor.wall.color);
    tweenColor(m.fabric, decor.fabric.color);
    tweenColor(m.wood, decor.wood);
    tweenColor(m.metal, decor.metal);
    tweenColor(m.rug, decor.rug);
    tweenColor(m.accent, decor.accent);
    if (decor.floor.id !== lastFloor) {
      lastFloor = decor.floor.id;
      drawFloor(floorTex.canvas, decor.floor);
      floorTex.tex.repeat.set(decor.floor.id === 'cimento' ? 2 : 3, decor.floor.id === 'cimento' ? 2 : 3);
      floorTex.tex.needsUpdate = true;
      m.floor.roughness = decor.floor.id === 'cimento' ? 0.35 : 0.55;
    }
    drawArt(artTex.canvas, decor);
    artTex.tex.needsUpdate = true;
    const visiblePlants = Math.round(decor.plants * plantGroups.length);
    plantGroups.forEach((g, i) => (g.visible = i < visiblePlants));
    lampColor = decor.lampColor;
    lampLights.forEach((l) => l.color.set(lampColor));
    m.bulb.emissive.set(lampColor);
  });

  // ---------- Sol ----------
  const unSun = onSun(({ position, intensity, night, sky }) => {
    const [x, y, z] = sunVector(position, 40);
    sun.position.set(5 + x, Math.max(y, 0.5), 4 + z);
    const day = Math.min(1, Math.sqrt(intensity));
    sun.intensity = day * 3.6;
    sun.color.set(mixHex('#f0a466', '#fff4e5', Math.min(1, Math.max(0, position.altitude / 30))));
    hemi.intensity = 0.06 + day * 1.1;
    hemi.color.set(mixHex('#6f7f9a', '#e8f0ea', day));
    scene.environmentIntensity = 0.06 + day * 0.3;
    paintSky(sky.top, sky.bottom);
    m.outside.color.set(mixHex('#2a3633', '#f4f8f2', Math.max(0.15, day)));
    // Luminárias: quase apagadas de dia, acolhedoras à noite.
    lampLights.forEach((l) => (l.intensity = (l.userData.max as number) * (night > 0.05 ? 0.4 + night * 1.6 : 0.05)));
    m.bulb.emissiveIntensity = 0.3 + night * 2;
    renderer.toneMappingExposure = 1.1;
  });

  // ---------- Câmera e movimento ----------
  const start = SPOTS[0];
  const pos: Point = { x: start.x, z: start.z };
  let yaw = start.heading; // graus, 0 = norte
  let pitch = -4;
  let walkTarget: Point | null = null;
  const keys = new Set<string>();
  const hold = { forward: 0, turn: 0 };

  const updateRoom = () => {
    if (roomLabel) roomLabel.textContent = zoneAt(pos)?.label ?? '';
  };

  const applyCamera = () => {
    camera.position.set(pos.x, EYE_HEIGHT, pos.z);
    camera.rotation.y = -yaw * DEG;
    camera.rotation.x = pitch * DEG;
  };
  applyCamera();
  updateRoom();

  const goToSpot = (id: string) => {
    const spot = SPOTS.find((s) => s.id === id);
    if (!spot) return;
    walkTarget = null;
    const jump = () => {
      pos.x = spot.x;
      pos.z = spot.z;
      yaw = spot.heading;
      pitch = spot.pitch ?? -4;
      applyCamera();
      updateRoom();
    };
    if (reduced || !fader) return jump();
    gsap
      .timeline()
      .to(fader, { opacity: 1, duration: 0.25, ease: 'power2.in' })
      .add(jump)
      .to(fader, { opacity: 0, duration: 0.45, ease: 'power2.out' });
  };

  // Arrastar para olhar; clique curto no piso para andar até lá.
  const raycaster = new THREE.Raycaster();
  let drag: { x: number; y: number; moved: boolean; id: number } | null = null;
  const onDown = (e: PointerEvent) => {
    drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true;
      canvas.setPointerCapture(e.pointerId);
    }
    if (!drag.moved) return;
    yaw -= dx * 0.22;
    if (e.pointerType === 'mouse') pitch = Math.max(-40, Math.min(35, pitch + dy * 0.18));
    drag.x = e.clientX;
    drag.y = e.clientY;
    walkTarget = null;
  };
  const onUp = (e: PointerEvent) => {
    if (!drag) return;
    const wasClick = !drag.moved;
    drag = null;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (!wasClick) return;
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(floorMeshes, false)[0];
    if (hit && hit.distance < 12) walkTarget = { x: hit.point.x, z: hit.point.z };
  };
  const onCancel = () => (drag = null);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);

  const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  const onKeyDown = (e: KeyboardEvent) => {
    if (!MOVE_KEYS.includes(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
    walkTarget = null;
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  const onBlur = () => keys.clear();
  canvas.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('blur', onBlur);

  // Botões na tela (seguram enquanto pressionados).
  const padButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-pad]'));
  const padHandlers = padButtons.map((btn) => {
    const [axis, value] = btn.dataset.pad!.split(':') as ['forward' | 'turn', string];
    const down = (e: PointerEvent) => {
      e.preventDefault();
      hold[axis] = Number(value);
      walkTarget = null;
      btn.setPointerCapture(e.pointerId);
    };
    const up = () => (hold[axis] = 0);
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    return () => {
      btn.removeEventListener('pointerdown', down);
      btn.removeEventListener('pointerup', up);
      btn.removeEventListener('pointercancel', up);
      btn.removeEventListener('lostpointercapture', up);
    };
  });

  const spotButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-tour-spot]'));
  const onSpot = (e: Event) => goToSpot((e.currentTarget as HTMLElement).dataset.tourSpot!);
  spotButtons.forEach((b) => b.addEventListener('click', onSpot));

  const fullBtn = root.querySelector<HTMLButtonElement>('[data-tour-fullscreen]');
  const onFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void viewport.requestFullscreen?.();
  };
  fullBtn?.addEventListener('click', onFull);

  // ---------- Laço ----------
  const clock = new THREE.Clock();
  const frame = () => {
    const dt = Math.min(clock.getDelta(), 0.05);
    let forward = hold.forward;
    let strafe = 0;
    let turn = hold.turn;
    if (keys.has('KeyW') || keys.has('ArrowUp')) forward += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) forward -= 1;
    if (keys.has('KeyA')) strafe -= 1;
    if (keys.has('KeyD')) strafe += 1;
    if (keys.has('ArrowLeft')) turn -= 1;
    if (keys.has('ArrowRight')) turn += 1;

    yaw += turn * TURN_SPEED * dt;

    let moved = false;
    if (forward || strafe) {
      const f = headingVector(yaw);
      const r = headingVector(yaw + 90);
      const len = Math.hypot(forward, strafe);
      const step = (WALK_SPEED * dt) / len;
      const next = resolveMove(pos, {
        x: pos.x + (f.x * forward + r.x * strafe) * step,
        z: pos.z + (f.z * forward + r.z * strafe) * step,
      });
      moved = next.x !== pos.x || next.z !== pos.z;
      pos.x = next.x;
      pos.z = next.z;
    } else if (walkTarget) {
      const dx = walkTarget.x - pos.x;
      const dz = walkTarget.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) {
        walkTarget = null;
      } else {
        // Vira suavemente para o destino enquanto anda.
        const targetYaw = Math.atan2(dx, -dz) / DEG;
        let diff = ((targetYaw - yaw + 540) % 360) - 180;
        yaw += diff * Math.min(1, dt * 4);
        const step = Math.min(dist, WALK_SPEED * dt);
        const next = resolveMove(pos, { x: pos.x + (dx / dist) * step, z: pos.z + (dz / dist) * step });
        if (next.x === pos.x && next.z === pos.z) walkTarget = null;
        pos.x = next.x;
        pos.z = next.z;
        moved = true;
        diff = 0;
      }
    }
    if (moved) updateRoom();
    applyCamera();
    renderer.render(scene, camera);
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = viewport;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 600 ? 78 : 68;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(viewport);
  resize();

  const io = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) clock.getDelta();
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  });
  io.observe(viewport);
  frame();
  if (loading) loading.hidden = true;

  return () => {
    io.disconnect();
    ro.disconnect();
    unSun();
    unDecor();
    renderer.setAnimationLoop(null);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onCancel);
    canvas.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('blur', onBlur);
    padHandlers.forEach((off) => off());
    spotButtons.forEach((b) => b.removeEventListener('click', onSpot));
    fullBtn?.removeEventListener('click', onFull);
    Object.values(m).forEach((mat) => gsap.killTweensOf((mat as THREE.MeshStandardMaterial).color));
    disposables.forEach((d) => d.dispose());
    envTexture.dispose();
    pmrem.dispose();
    renderer.dispose();
  };
}
