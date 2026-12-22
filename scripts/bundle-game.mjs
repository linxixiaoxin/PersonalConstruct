import { build } from 'esbuild'

// Keep the runtime and its storage driver in one file even under pnpm symlinks.
await build({
  entryPoints: ['netlify/functions/game.mjs'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  footer: { js: "export const config = { path: '/play/*' }" },
  outfile: '.game-functions/game.mjs',
})
