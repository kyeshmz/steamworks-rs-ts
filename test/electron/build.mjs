import { cp, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { packager } from '@electron/packager'
import { asar, nativeFolder } from './asar.mjs'
import { osxSign } from './mac-sign.mjs'

const require = createRequire(import.meta.url)
const binding = path.dirname(require.resolve('@kyeshmz/steamworks.ts'))
// macOS only: `-` signs ad-hoc; a Developer ID identity also works.
const identity = process.env.STEAMWORKS_EXAMPLE_SIGN_IDENTITY

const [appPath] = await packager({
    dir: import.meta.dirname,
    overwrite: true,
    asar,
    osxSign: identity ? osxSign(identity) : undefined,
    prune: false,
    ignore: [/^\/node_modules(?:\/|$)/, /^\/build\.mjs$/, /^\/asar(?:-smoke)?\.mjs$/, /^\/asar-smoke-main\.cjs$/, /^\/mac-sign\.mjs$/],
    afterCopy: [async ({ buildPath, platform, arch }) => {
        // pnpm links this dependency to the repository root. Ship only its runtime.
        const destination = path.join(buildPath, 'node_modules', '@kyeshmz', 'steamworks.ts')
        await mkdir(destination, { recursive: true })
        for (const file of ['package.json', 'index.js', path.join('dist', nativeFolder(platform, arch))]) {
            await cp(path.join(binding, file), path.join(destination, file), { recursive: true })
        }
    }],
})
console.log(appPath)
