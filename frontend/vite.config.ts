import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { friendsDevRelayPlugin } from './friendsDevRelay.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), svelte(), friendsDevRelayPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
