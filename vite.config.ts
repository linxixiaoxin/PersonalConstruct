import { defineConfig } from 'vite'
import { createWorldRoute } from './world/routes.mjs'
export default defineConfig({
  plugins: [
    {
      name: 'local-world',
      configureServer(server) {
        const route = createWorldRoute('private/development')
        server.middlewares.use((req, res, next) => {
          if (req.url?.startsWith('/world/') || req.url?.startsWith('/auth/callback'))
            void route(req, res)
          else next()
        })
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/data/book.json')) return 'observations'
          if (id.includes('/node_modules/')) return 'vendor'
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/*.pdf',
        '**/private/**',
        '**/scripts/**',
        '**/qa/**',
      ],
    },
    proxy: { '/api': 'http://127.0.0.1:4173' },
  },
})
