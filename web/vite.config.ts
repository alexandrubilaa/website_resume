import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // GitHub Pages subpath: https://alexandrubilaa.github.io/website_resume/
  base: '/website_resume/',
  plugins: [react()],
  server: { host: true, port: 5173 },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('/three/')) return 'vendor-three'
          if (
            id.includes('/@react-three/') ||
            id.includes('/postprocessing/') ||
            id.includes('/three-stdlib/') ||
            id.includes('/troika-')
          ) {
            return 'vendor-r3f'
          }
          if (id.includes('/framer-motion/')) return 'vendor-motion'
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
            return 'vendor-react'
          }
        },
      },
    },
  },
})
