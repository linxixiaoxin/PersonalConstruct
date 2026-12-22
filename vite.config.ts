import { localGame } from './world/local-game.mjs'
import { defineConfig } from 'vite'
import { dictate } from './world/dictate.mjs'
import { createWorldRoute } from './world/routes.mjs'
export default defineConfig({
  define: { __CIRCLE_BUILD__: JSON.stringify(process.env.CIRCLE_BUILD === '1') },
  plugins: [
    {
      name: 'local-world',
      configureServer(server) {
        const route = createWorldRoute('private/development')
        server.middlewares.use((req, res, next) => {
          if (req.url === '/dictate') {
            void dictate(req, res, (data, status = 200) => {
              res.writeHead(status, {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store',
              })
              res.end(JSON.stringify(data))
            }).catch(next)
            return
          }
          if (req.url?.startsWith('/play/')) return void localGame(req, res)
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
          if (id.includes('/@dimforge/rapier3d-compat/')) return 'g17-physics'
          if (id.includes('/node_modules/three/')) return 'road-3d'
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
