// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://davirios.github.io',
  build: { inlineStylesheets: 'auto' },
  vite: {
    // A maquete 3D (Three.js) fica num pedaço separado, carregado sob demanda.
    build: { chunkSizeWarningLimit: 700 },
  },
});
