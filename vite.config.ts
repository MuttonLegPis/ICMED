import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 1420,
    strictPort: true,
    // Windows locks files that cargo is writing.
    watch: { ignored: ['**/src-tauri/**', '**/target/**'] },
  },
})
