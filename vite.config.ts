import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tsconfigPaths from 'vite-tsconfig-paths'
import { applyPreviewEnv } from './src/lib/staging-env'

applyPreviewEnv(process.env)

export default defineConfig({
  environments: {
    // Licenses of the open-source code in the browser bundle, linked from /legal-notice.
    client: { build: { license: { fileName: 'licenses.txt' } } },
  },
  plugins: [
    tsconfigPaths(),
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tailwindcss(),
    tanstackStart(), // must come before viteReact()
    viteReact(),
  ],
})
