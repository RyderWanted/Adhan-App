import { existsSync } from 'node:fs'
import { defineConfig } from 'vite'

// The duas can't be shared until Open Dua confirms the licence.
// "npm run share" builds the app without them, and so does a copy
// from GitHub, where src/duas.json is missing.
function leaveOutDuas(mode) {
  return {
    name: 'leave-out-duas',
    enforce: 'pre',
    resolveId(id) {
      if (!id.endsWith('/duas.json')) return
      if (mode === 'share' || !existsSync('src/duas.json')) return '\0no-duas'
    },
    load(id) {
      if (id === '\0no-duas') return 'export default { categories: [], duas: [] }'
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [leaveOutDuas(mode)],
}))
