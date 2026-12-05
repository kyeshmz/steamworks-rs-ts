import { spawnSync } from 'node:child_process'
import { appendFile, cp, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { packager } from '@electron/packager'
import { asar, nativeFolder } from './asar.mjs'
import { osxSign } from './mac-sign.mjs'

const [consumer, ...electronArgs] = process.argv.slice(2)
if (!consumer) throw new Error('Usage: node asar-smoke.mjs <consumer directory> [Electron args]')
const require = createRequire(import.meta.url)
const consumerRequire = createRequire(path.resolve(consumer, 'package.json'))
const installed = path.dirname(consumerRequire.resolve('@kyeshmz/steamworks.ts/package.json'))
const name = 'steamworks-asar-smoke'
const mac = process.platform === 'darwin'

function launch(executable, env = {}) {
    const result = spawnSync(executable, electronArgs, { encoding: 'utf8', timeout: 120_000, env: { ...process.env, ...env } })
    process.stdout.write(result.stdout ?? '')
    process.stderr.write(result.stderr ?? '')
    if (result.status !== 0) {
        throw new Error(`Packaged app exited with ${result.status ?? result.signal ?? result.error}`)
    }
}

// Records architectures, signatures and entitlements, and fails unless the bundle verifies.
async function describeMacApp(bundle) {
    const shipped = path.join(bundle, 'Contents', 'Resources', 'app.asar.unpacked', 'node_modules', '@kyeshmz', 'steamworks.ts', 'dist', 'osx')
    const files = [path.join(bundle, 'Contents', 'MacOS', name), ...(await readdir(shipped)).map(file => path.join(shipped, file))]
    const run = (command, args) => {
        const result = spawnSync(command, args, { encoding: 'utf8' })
        return { status: result.status, output: `${result.stdout}${result.stderr}`.trim() }
    }
    const verify = run('codesign', ['--verify', '--deep', '--strict', '--verbose=2', bundle])
    const lines = [
        `### Packaged macOS app, ${process.arch} process on ${run('uname', ['-m']).output} host`,
        '```',
        ...files.map(file => `${path.basename(file)}: ${run('lipo', ['-archs', file]).output}`),
        '--- Signature of libsteam_api.dylib as installed from npm',
        run('codesign', ['-dv', path.join(installed, 'dist', 'osx', 'libsteam_api.dylib')]).output,
        '--- Signatures and entitlements in the packaged app',
        run('codesign', ['-dv', bundle]).output,
        run('codesign', ['-d', '--entitlements', '-', bundle]).output,
        ...files.slice(1).map(file => run('codesign', ['-dv', file]).output),
        verify.output,
        '```',
    ]
    console.log(lines.join('\n'))
    if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`)
    if (verify.status !== 0) throw new Error('codesign --verify failed')
}

const work = await mkdtemp(path.join(os.tmpdir(), `${name}-`))
try {
    const appDir = path.join(work, 'app')
    const moduleDir = path.join(appDir, 'node_modules', '@kyeshmz', 'steamworks.ts')
    await mkdir(moduleDir, { recursive: true })
    for (const file of ['package.json', 'index.js', path.join('dist', nativeFolder(process.platform, process.arch))]) {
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
        osxSign: mac ? osxSign('-') : undefined,
    })
    const executable = {
        darwin: path.join(output, `${name}.app`, 'Contents', 'MacOS', name),
        win32: path.join(output, `${name}.exe`),
        linux: path.join(output, name),
    }[process.platform]
    if (mac) await describeMacApp(path.join(output, `${name}.app`))
    launch(executable)
    if (mac) {
        // Stand in for Steam's overlay injection with a library signed by Valve's team, not the app's.
        const library = path.join(installed, 'dist', 'osx', 'libsteam_api.dylib')
        launch(executable, { DYLD_INSERT_LIBRARIES: library, STEAMWORKS_EXPECT_INSERTED: library })
    }
} finally {
    await rm(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }).catch(error => {
        console.warn(`Could not remove ${work}: ${error.message}`)
    })
}
