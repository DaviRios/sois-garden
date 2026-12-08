import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mixHex, sunVector } from '../lib/sun';
import { onSun } from './sun-state';
import { prefersReducedMotion, type Cleanup } from './types';

const PALETTE = {
  forest: '#315c49',
  sage: '#92b5a0',
  cream: '#f2eee5',
  sand: '#d9a77c',
  dark: '#25332d',
  leaf: '#4f7a64',
  lawn: '#a6c3ae',
  wood: '#a77b57',
};

const FLOORS = 10;
const FLOOR_H = 3.2;
const WIDTH = 16; // leste-oeste (X)
const DEPTH = 10; // norte-sul (Z, norte = -Z)

/** Gerador pseudoaleatório determinístico, para a maquete ser sempre igual. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function mountBuilding(viewport: HTMLElement): Cleanup {
  const canvas = viewport.querySelector<HTMLCanvasElement>('[data-building-canvas]')!;
  const loading = viewport.querySelector<HTMLElement>('[data-building-loading]');
  const fallback = viewport.querySelector<HTMLElement>('[data-building-fallback]');
  const compass = viewport.querySelector<HTMLElement>('[data-compass]');

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    if (loading) loading.hidden = true;
    if (fallback) fallback.hidden = false;
    canvas.hidden = true;
    return () => {};
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  // Ambiente de estúdio para reflexos realistas no vidro e no concreto.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.8;
  scene.fog = new THREE.Fog('#c9d6cc', 110, 230);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 400);
  camera.position.set(42, 26, -46);

  const disposables: { dispose: () => void }[] = [];
  const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
    disposables.push(m);
    return m;
  };
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const keep = <T extends { dispose: () => void }>(o: T): T => {
    disposables.push(o);
    return o;
  };
  const add = (mesh: THREE.Mesh, cast = true, receive = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    scene.add(mesh);
    return mesh;
  };

  const phys = (params: THREE.MeshPhysicalMaterialParameters) => {
    const p = new THREE.MeshPhysicalMaterial(params);
    disposables.push(p);
    return p;
  };

  const m = {
    lawn: mat('#7f9c72', { roughness: 1 }),
    path: mat('#cfc6b6', { roughness: 0.95 }),
    concrete: mat('#e9e4da', { roughness: 0.82 }),
    slab: mat('#d9d3c7', { roughness: 0.75 }),
    wood: mat('#8a5f3c', { roughness: 0.55 }),
    planter: mat('#3a3d3a', { roughness: 0.7 }),
    bush: mat('#2f5a3f', { roughness: 0.9 }),
    bushLight: mat('#4e7a4f', { roughness: 0.9 }),
    trunk: mat('#4d3b2c', { roughness: 1 }),
    ipe: mat('#d9a441', { roughness: 0.85 }),
    glass: phys({ color: '#1e2a2a', roughness: 0.05, metalness: 0.1, clearcoat: 1, reflectivity: 0.9 }),
    glassDark: phys({ color: '#1b2426', roughness: 0.04, metalness: 0.15, clearcoat: 1, reflectivity: 1 }),
    greenhouse: phys({ color: '#dfe9e3', roughness: 0.05, transmission: 0.85, thickness: 0.2, transparent: true, opacity: 0.55 }),
    water: phys({ color: '#5f8c93', roughness: 0.05, metalness: 0.2, clearcoat: 1 }),
    railing: phys({ color: '#cfe0dc', roughness: 0.05, transparent: true, opacity: 0.35 }),
  };

  // Terreno com textura de grama gerada em canvas (sem baixar imagens).
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = grassCanvas.height = 256;
  const g2d = grassCanvas.getContext('2d');
  if (g2d) {
    g2d.fillStyle = '#7f9c72';
    g2d.fillRect(0, 0, 256, 256);
    const grassRand = seeded(3);
    for (let i = 0; i < 9000; i++) {
      const shade = 90 + Math.floor(grassRand() * 70);
      g2d.fillStyle = `rgba(${shade - 40}, ${shade + 10}, ${shade - 50}, 0.35)`;
      g2d.fillRect(grassRand() * 256, grassRand() * 256, 1.5, 1.5 + grassRand() * 2);
    }
  }
  const grassTex = new THREE.CanvasTexture(grassCanvas);
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(18, 18);
  grassTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(grassTex);
  m.lawn.map = grassTex;
  m.lawn.color.set('#ffffff');
  const ground = add(new THREE.Mesh(geo(new THREE.CircleGeometry(90, 64)), m.lawn), false, true);
  ground.rotation.x = -Math.PI / 2;

  const pathGeo = geo(new THREE.BoxGeometry(3, 0.06, 44));
  add(new THREE.Mesh(pathGeo, m.path), false, true).position.set(0, 0.03, -24);
  const loop = add(new THREE.Mesh(geo(new THREE.TorusGeometry(24, 0.9, 4, 72)), m.path), false, true);
  loop.rotation.x = -Math.PI / 2;
  loop.scale.set(1, 1, 0.02);
  loop.position.y = 0.04;
  const pond = add(new THREE.Mesh(geo(new THREE.CylinderGeometry(4, 4, 0.1, 40)), m.water), false, true);
  pond.position.set(-16, 0.05, -12);

  // Torre
  const tower = new THREE.Group();
  scene.add(tower);
  const slabGeo = geo(new THREE.BoxGeometry(WIDTH + 0.6, 0.4, DEPTH + 0.6));
  const coreGeo = geo(new THREE.BoxGeometry(WIDTH, FLOOR_H - 0.4, DEPTH));
  const balconyGeo = geo(new THREE.BoxGeometry(WIDTH + 0.6, 0.3, 2.4));
  const railGeo = geo(new THREE.BoxGeometry(WIDTH + 0.6, 1.1, 0.04));
  const planterGeo = geo(new THREE.BoxGeometry(WIDTH + 0.6, 0.8, 0.5));
  const bushGeo = geo(new THREE.IcosahedronGeometry(0.55, 2));
  const finGeo = geo(new THREE.BoxGeometry(0.14, FLOOR_H - 0.4, 0.7));
  const windowGeo = geo(new THREE.PlaneGeometry(3.2, 2.2));
  const windowSideGeo = geo(new THREE.PlaneGeometry(2.2, 2.2));
  const lit = phys({ color: '#20292a', roughness: 0.05, clearcoat: 1, emissive: new THREE.Color('#ffc98a'), emissiveIntensity: 0 });
  const rand = seeded(7);
  const windows: THREE.Mesh[] = [];

  for (let f = 0; f < FLOORS; f++) {
    const y = f * FLOOR_H;
    const slab = new THREE.Mesh(slabGeo, m.slab);
    slab.position.set(0, y + FLOOR_H - 0.2, 0);
    const core = new THREE.Mesh(coreGeo, m.concrete);
    core.position.set(0, y + (FLOOR_H - 0.4) / 2, 0);
    [slab, core].forEach((mesh) => {
      mesh.castShadow = mesh.receiveShadow = true;
      tower.add(mesh);
    });

    // Janelas nas fachadas norte e sul; algumas acendem à noite.
    for (let k = 0; k < 4; k++) {
      for (const side of [-1, 1]) {
        const win = new THREE.Mesh(windowGeo, rand() > 0.45 ? lit : m.glassDark);
        win.position.set(-6 + k * 4, y + 1.4, side * (DEPTH / 2 + 0.01));
        win.rotation.y = side < 0 ? Math.PI : 0;
        tower.add(win);
        windows.push(win);
      }
    }
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const win = new THREE.Mesh(windowSideGeo, rand() > 0.5 ? lit : m.glassDark);
        win.position.set(side * (WIDTH / 2 + 0.01), y + 1.4, -2.5 + k * 5);
        win.rotation.y = (side * Math.PI) / 2;
        tower.add(win);
      }
      // Brises de madeira nas fachadas leste e oeste.
      for (let k = 0; k < 7; k++) {
        const fin = new THREE.Mesh(finGeo, m.wood);
        fin.position.set(side * (WIDTH / 2 + 0.45), y + (FLOOR_H - 0.4) / 2, -4.2 + k * 1.4);
        fin.castShadow = true;
        tower.add(fin);
      }
    }

    // Varanda jardim na fachada norte (-Z).
    const balcony = new THREE.Mesh(balconyGeo, m.slab);
    balcony.position.set(0, y + 0.15, -DEPTH / 2 - 1.2);
    const planter = new THREE.Mesh(planterGeo, m.planter);
    planter.position.set(0, y + 0.7, -DEPTH / 2 - 2.15);
    [balcony, planter].forEach((mesh) => {
      mesh.castShadow = mesh.receiveShadow = true;
      tower.add(mesh);
    });
    const rail = new THREE.Mesh(railGeo, m.railing);
    rail.position.set(0, y + 0.85, -DEPTH / 2 - 2.42);
    tower.add(rail);
    for (let b = 0; b < 12; b++) {
      const bush = new THREE.Mesh(bushGeo, rand() > 0.5 ? m.bush : m.bushLight);
      const s = 0.7 + rand() * 0.6;
      bush.scale.set(s, s * (0.9 + rand() * 0.6), s);
      bush.position.set(-WIDTH / 2 + 0.6 + b * 1.37, y + 1.3, -DEPTH / 2 - 2.15);
      bush.castShadow = true;
      tower.add(bush);
    }
  }

  // Rooftop com estufa e canteiros.
  const roofY = FLOORS * FLOOR_H;
  const roofGarden = new THREE.Mesh(geo(new THREE.BoxGeometry(WIDTH - 2, 0.5, DEPTH - 2)), m.bushLight);
  roofGarden.position.set(-1, roofY + 0.25, 0);
  const greenhouse = new THREE.Mesh(geo(new THREE.BoxGeometry(5, 2.6, 4)), m.greenhouse);
  greenhouse.position.set(4.5, roofY + 1.5, 1);
  [roofGarden, greenhouse].forEach((mesh) => {
    mesh.castShadow = true;
    tower.add(mesh);
  });

  // Árvores preservadas (40) e o ipê centenário.
  const trunkGeo = geo(new THREE.CylinderGeometry(0.18, 0.3, 1, 10));
  // Copa irregular: esfera com ruído nos vértices, para não parecer uma bola lisa.
  const canopyGeo = geo(new THREE.IcosahedronGeometry(1, 3));
  {
    const pos = canopyGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = Math.sin(v.x * 5.1) * Math.cos(v.y * 4.3) * Math.sin(v.z * 6.7);
      v.multiplyScalar(1 + n * 0.18);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    canopyGeo.computeVertexNormals();
  }
  const placeTree = (x: number, z: number, h: number, r: number, material: THREE.Material) => {
    const trunk = new THREE.Mesh(trunkGeo, m.trunk);
    trunk.scale.set(1, h, 1);
    trunk.position.set(x, h / 2, z);
    trunk.castShadow = true;
    scene.add(trunk);
    // Copa formada por alguns volumes sobrepostos.
    const blobs = 3 + Math.floor(rand() * 3);
    for (let b = 0; b < blobs; b++) {
      const canopy = new THREE.Mesh(canopyGeo, material);
      const s = r * (0.55 + rand() * 0.35);
      canopy.scale.set(s, s * (0.8 + rand() * 0.3), s);
      canopy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      canopy.position.set(x + (rand() - 0.5) * r, h + r * 0.5 + rand() * r * 0.6, z + (rand() - 0.5) * r);
      canopy.castShadow = true;
      canopy.receiveShadow = true;
      scene.add(canopy);
    }
  };

  let planted = 0;
  let guard = 0;
  while (planted < 40 && guard++ < 500) {
    const angle = rand() * Math.PI * 2;
    const dist = 13 + rand() * 34;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (Math.abs(x) < 2.6 && z < -6) continue; // caminho de entrada
    if (Math.hypot(x + 16, z + 12) < 5.5) continue; // lago
    placeTree(x, z, 2 + rand() * 2.5, 1.6 + rand() * 1.6, rand() > 0.5 ? m.bush : m.bushLight);
    planted++;
  }
  placeTree(-22, 14, 4.5, 3.4, m.ipe);

  // Luzes
  const hemi = new THREE.HemisphereLight('#dfe9e1', '#6d8a76', 0.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e5', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -50;
  sun.shadow.camera.right = 50;
  sun.shadow.camera.top = 50;
  sun.shadow.camera.bottom = -50;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 200;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  sun.target.position.set(0, 8, 0);
  scene.add(sun, sun.target);

  // Disco do sol com halo e um raio tracejado até a torre: mostra de onde vem a luz.
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d');
  if (gctx) {
    const g = gctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,250,235,1)');
    g.addColorStop(0.18, 'rgba(255,236,190,0.95)');
    g.addColorStop(0.4, 'rgba(255,214,150,0.35)');
    g.addColorStop(1, 'rgba(255,214,150,0)');
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, 128, 128);
  }
  const glowTex = keep(new THREE.CanvasTexture(glowCanvas));
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const sunSprite = new THREE.Sprite(
    keep(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false, toneMapped: false })),
  );
  sunSprite.scale.setScalar(26);
  scene.add(sunSprite);
  // Raio de luz: um feixe fino que sai do sol e termina numa seta sobre a torre.
  const rayMat = keep(
    new THREE.MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: 0.75, depthWrite: false, fog: false, toneMapped: false }),
  );
  const ray = new THREE.Group();
  const beam = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.18, 0.18, 1, 10, 1, true)), rayMat);
  const head = new THREE.Mesh(geo(new THREE.ConeGeometry(0.9, 2.4, 16)), rayMat);
  ray.add(beam, head);
  scene.add(ray);
  const rayEnd = new THREE.Vector3(0, 23, 0);
  const placeRay = (from: THREE.Vector3) => {
    const dir = rayEnd.clone().sub(from);
    const len = dir.length();
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    beam.quaternion.copy(q);
    head.quaternion.copy(q);
    beam.scale.set(1, len - 2.4, 1);
    beam.position.copy(from).addScaledVector(dir, (len - 2.4) / 2);
    head.position.copy(rayEnd).addScaledVector(dir, -1.2);
  };

  // Controles: girar sem zoom pela roda, para não sequestrar a rolagem da página.
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 11, 0);
  controls.enableDamping = true;
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.42;
  controls.autoRotate = !prefersReducedMotion();
  controls.autoRotateSpeed = 0.5;
  controls.update();
  // O OrbitControls bloqueia todo gesto de toque; liberamos o arraste vertical para a página
  // continuar rolando no celular. O arraste horizontal segue girando a maquete.
  canvas.style.touchAction = 'pan-y';

  const stopAuto = () => (controls.autoRotate = false);
  controls.addEventListener('start', stopAuto);

  const up = new THREE.Vector3(0, 1, 0);
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' ? 0.18 : e.key === 'ArrowRight' ? -0.18 : 0;
    if (!step) return;
    e.preventDefault();
    stopAuto();
    const offset = camera.position.clone().sub(controls.target).applyAxisAngle(up, step);
    camera.position.copy(controls.target).add(offset);
  };
  canvas.addEventListener('keydown', onKey);

  const updateCompass = () => {
    if (!compass) return;
    const f = controls.target.clone().sub(camera.position);
    const angle = Math.atan2(-f.x, -f.z);
    compass.style.setProperty('--compass', `${(angle * 180) / Math.PI}deg`);
  };

  const unsubscribe = onSun(({ position, intensity, night, sky }) => {
    const [x, y, z] = sunVector(position, 80);
    sun.position.set(x, Math.max(y, 2), z);
    const [sx, sy, sz] = sunVector(position, 120);
    sunSprite.position.set(sx, sy, sz);
    const above = position.altitude > -2;
    sunSprite.visible = ray.visible = above;
    sunSprite.material.opacity = Math.min(1, Math.max(0, (position.altitude + 2) / 6));
    const [rx, ry, rz] = sunVector(position, 46);
    placeRay(new THREE.Vector3(rx, Math.max(ry, 1) + 23, rz));
    // Luz direta cresce rápido depois do nascer; a luz ambiente nunca apaga de todo.
    const day = Math.min(1, Math.sqrt(intensity));
    // Contraste alto: sol forte e ambiente baixo, para a direção da luz e as sombras ficarem evidentes.
    sun.intensity = day * 6;
    sun.color.set(mixHex('#f0a466', '#fff4e5', Math.min(1, Math.max(0, position.altitude / 30))));
    hemi.intensity = 0.22 + day * 0.18;
    scene.environmentIntensity = 0.1 + day * 0.1;
    hemi.color.set(mixHex('#6f8aa0', '#e6efe8', day));
    hemi.groundColor.set(mixHex('#2c3a34', '#6d8a76', day));
    lit.emissiveIntensity = night * 1.6;
    renderer.toneMappingExposure = 1 + (1 - day) * 0.15;
    (scene.fog as THREE.Fog).color.set(sky.bottom);
  });

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = viewport;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 600 ? 48 : 36;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(viewport);
  resize();

  const frame = () => {
    controls.update();
    updateCompass();
    renderer.render(scene, camera);
  };

  // Só renderiza enquanto a maquete está na tela.
  const io = new IntersectionObserver(([entry]) => {
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  });
  io.observe(viewport);

  frame();
  if (loading) loading.hidden = true;

  return () => {
    io.disconnect();
    ro.disconnect();
    unsubscribe();
    canvas.removeEventListener('keydown', onKey);
    controls.removeEventListener('start', stopAuto);
    controls.dispose();
    renderer.setAnimationLoop(null);
    disposables.forEach((d) => d.dispose());
    envTexture.dispose();
    pmrem.dispose();
    renderer.dispose();
  };
}
