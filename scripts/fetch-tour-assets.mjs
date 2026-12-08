// Baixa da Poly Haven (licença CC0) os modelos e texturas usados no passeio 3D
// para public/tour. Rode com: node scripts/fetch-tour-assets.mjs
// Os arquivos finais ficam versionados, então o site não depende da Poly Haven em produção.
// Depois de baixar, os modelos foram otimizados com o gltf-transform e as texturas convertidas para WebP:
//   gltf-transform optimize <modelo>.gltf public/tour/<modelo>.glb --compress meshopt
//     --texture-compress webp --texture-size 1024 --simplify-ratio 0.5
//   texturas: redimensionadas para 1024 px (512 px nas de detalhe) e salvas em .webp com o sharp.
// Os .gltf e .jpg originais podem ser apagados depois disso.
import { mkdir, writeFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const OUT = 'public/tour';
const RES = '1k';
const UA = { 'User-Agent': 'sois-garden-asset-fetch' };

export const MODELS = [
  'modern_arm_chair_01',
  'dining_chair_02',
  'metal_stool_01',
  'modern_ceiling_lamp_01',
  'potted_plant_01',
  'potted_plant_02',
  'outdoor_table_chair_set_01',
  'hanging_picture_frame_02',
  'ceramic_vase_01',
];

// Texturas: só os mapas que o passeio usa.
export const TEXTURES = {
  plank_flooring_02: ['Diffuse', 'nor_gl', 'Rough'],
  dark_wooden_planks: ['Diffuse', 'nor_gl', 'Rough'],
  hangar_concrete_floor: ['Diffuse', 'nor_gl', 'Rough'],
  brown_planks_05: ['Diffuse', 'nor_gl'],
  long_white_tiles: ['Diffuse', 'nor_gl', 'Rough'],
  marble_01: ['Diffuse', 'Rough'],
  ash_veneer: ['Diffuse'],
  rough_linen: ['nor_gl'],
  plastered_wall: ['nor_gl'],
  poly_wool_herringbone: ['nor_gl'],
};

async function json(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function save(url, path) {
  if (await exists(path)) return;
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, Buffer.from(await res.arrayBuffer()));
  console.log('ok', path);
}

for (const id of MODELS) {
  const files = await json(`https://api.polyhaven.com/files/${id}`);
  const gltf = files.gltf[RES].gltf;
  const dir = join(OUT, 'models', id);
  await save(gltf.url, join(dir, `${id}.gltf`));
  for (const [rel, info] of Object.entries(gltf.include)) await save(info.url, join(dir, rel));
}

for (const [id, maps] of Object.entries(TEXTURES)) {
  const files = await json(`https://api.polyhaven.com/files/${id}`);
  for (const map of maps) {
    const entry = files[map][RES].jpg;
    await save(entry.url, join(OUT, 'textures', `${id}_${map.toLowerCase()}.jpg`));
  }
}
console.log('pronto');
