import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Asset names stay stable on purpose.
 *
 * A host that serves a cached `index.html` after a deploy (GitHub Pages keeps
 * HTML for a few minutes) would otherwise point at a hashed bundle that no
 * longer exists, and the page renders blank until the cache expires. Stable
 * names mean an old document and a new document both find their files.
 */
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
})
