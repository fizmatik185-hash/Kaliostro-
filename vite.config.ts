import { defineConfig } from 'vite'
import { version } from './package.json'

export default defineConfig({
  base: './',
  define: { __GAME_VERSION__: JSON.stringify(version) },
  build: { target: ['es2020', 'safari15'], assetsInlineLimit: 1024 },
  server: { port: 3000, host: '0.0.0.0' },
})
