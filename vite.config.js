import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/bens-playbook/',
  // two pages: the recipe book, and the pantry at /bens-playbook/pantry/
  build: { rolldownOptions: { input: ['index.html', 'pantry/index.html'] } },
})
