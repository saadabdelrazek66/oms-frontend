import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-framework',
              test: /node_modules[\\/](vue|vue-router|pinia|@vue)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-realtime',
              test: /node_modules[\\/](axios|laravel-echo|pusher-js)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
})
