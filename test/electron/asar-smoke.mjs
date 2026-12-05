import { spawnSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { packager } from '@electron/packager'
import { asar } from './asar.mjs'

const [consumer, ...electronArgs] = process.argv.slice(2)
if (!consumer) throw new Error('Usage: node asar-smoke.mjs <consumer directory> [Electron args]')
const require = createRequire(import.meta.url)
const consumerRequire = createRequire(path.resolve(consumer, 'package.json'))
const installed = path.dirname(consumerRequire.resolve('@kyeshmz/steamworks.ts/package.json'))
const name = 'steamworks-asar-smoke'

const work = await mkdtemp(path.join(os.tmpdir(), `${name}-`))
try {
    const appDir = path.join(work, 'app')
    const moduleDir = path.join(appDir, 'node_modules', '@kyeshmz', 'steamworks.ts')
    await mkdir(moduleDir, { recursive: true })
    for (const file of ['package.json', 'index.js', 'dist']) {
        await cp(path.join(installed, file), path.join(moduleDir, file), { recursive: true })
    }
    await cp(path.join(import.meta.dirname, 'asar-smoke-main.cjs'), path.join(appDir, 'main.cjs'))
    await writeFile(path.join(appDir, 'package.json'), JSON.stringify({ name, version: '0.0.0', main: 'main.cjs' }))

    const [output] = await packager({
        dir: appDir,
        out: path.join(work, 'out'),
        overwrite: true,
        prune: false,
        electronVersion: require('electron/package.json').version,
        asar,
    })
    const executable = {
        darwin: path.join(output, `${name}.app`, 'Contents', 'MacOS', name),
        win32: path.join(output, `${name}.exe`),
        linux: path.join(output, name),
    }[process.platform]
    const result = spawnSync(executable, electronArgs, { encoding: 'utf8', timeout: 120_000 })
    process.stdout.write(result.stdout ?? '')
    process.stderr.write(result.stderr ?? '')
    if (result.status !== 0) {
        throw new Error(`Packaged app exited with ${result.status ?? result.signal ?? result.error}`)
    }
} finally {
    await rm(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }).catch(error => {
        console.warn(`Could not remove ${work}: ${error.message}`)
    })
}
