import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import frappeui from 'frappe-ui/vite'
import path from 'node:path'
import { mockApi } from './mock-api.js'

export default defineConfig({
  plugins: [frappeui({ frappeProxy: false, jinjaBootData: false, buildConfig: false }), vue(), mockApi()],
  resolve: { alias: { '@': path.resolve(__dirname, 'gen') } },
  // frappe-ui 1.2.0: dev pre-bundling can't resolve #utils/* in frappe-ui/charts (see vue-architecture scaffold.md)
  optimizeDeps: { exclude: ['frappe-ui/charts'] },
})
