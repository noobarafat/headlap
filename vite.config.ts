import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/** Written as React, shipped with Preact: the whole page is a few dozen KB, so it opens fast on a phone in a truck. */
export const alias = {
  'react-dom/client': 'preact/compat/client',
  'react-dom': 'preact/compat',
  'react/jsx-dev-runtime': 'preact/jsx-runtime',
  'react/jsx-runtime': 'preact/jsx-runtime',
  react: 'preact/compat',
}

// Relative paths, so the build works at any address: a GitHub Pages folder, a domain or a local file server.
export default defineConfig({
  base: './',
  resolve: { alias },
  plugins: [react()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: { input: { site: 'index.html', app: 'app.html', link: 'link.html' } },
  },
})
