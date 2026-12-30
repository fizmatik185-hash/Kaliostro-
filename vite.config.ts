import { defineConfig } from 'vite'
import metadata from './package.json' with { type: 'json' }

export default defineConfig({
  base: './',
  define: { __GAME_VERSION__: JSON.stringify(metadata.version) },
  build: { target: ['es2020', 'safari15'], assetsInlineLimit: 1024 },
  server: { port: 3000, host: '0.0.0.0' },
})
