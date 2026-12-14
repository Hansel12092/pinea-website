import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the site from /<repo>/; the deploy workflow sets this.
  base: process.env.BASE_PATH ?? '/',
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  build: {
    // Two pages: the restaurant demo and the concept home listing at /home/.
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        home: resolve(import.meta.dirname, 'home/index.html'),
        product: resolve(import.meta.dirname, 'product/index.html'),
        uppdoo: resolve(import.meta.dirname, 'uppdoo/index.html'),
        demo: resolve(import.meta.dirname, 'demo/index.html'),
        studio: resolve(import.meta.dirname, 'studio/index.html'),
      },
    },
  },
})
