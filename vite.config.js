import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'


export default defineConfig({
   base: '/secret-santa/',
  devtools: {
    apply: 'serve',
  },
  plugins: [react()],
})
