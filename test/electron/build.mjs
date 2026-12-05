import { cp, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { packager } from '@electron/packager'
import { asar } from './asar.mjs'

const require = createRequire(import.meta.url)
const binding = path.dirname(require.resolve('@kyeshmz/steamworks.ts'))

await packager({
    dir: import.meta.dirname,
    overwrite: true,
    asar,
    prune: false,
    ignore: [/^\/node_modules(?:\/|$)/, /^\/build\.mjs$/, /^\/asar(?:-smoke)?\.mjs$/, /^\/asar-smoke-main\.cjs$/],
    afterCopy: [async ({ buildPath }) => {
        // pnpm links this dependency to the repository root. Ship only its runtime.
        const destination = path.join(buildPath, 'node_modules', '@kyeshmz', 'steamworks.ts')
        await mkdir(destination, { recursive: true })
        for (const file of ['package.json', 'index.js', 'dist']) {
            await cp(path.join(binding, file), path.join(destination, file), { recursive: true })
        }
    }],
})
