const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { app } = require('electron')

const NATIVE_FILES = {
    'win32-x64': ['win64/steamworksjs.win32-x64-msvc.node', 'win64/steam_api64.dll'],
    'darwin-x64': ['osx/steamworksjs.darwin-x64.node', 'osx/libsteam_api.dylib'],
    'darwin-arm64': ['osx/steamworksjs.darwin-arm64.node', 'osx/libsteam_api.dylib'],
    'linux-x64': ['linux64/steamworksjs.linux-x64-gnu.node', 'linux64/libsteam_api.so'],
    'linux-arm64': ['linuxarm64/steamworksjs.linux-arm64-gnu.node', 'linuxarm64/libsteam_api.so'],
}

app.whenReady().then(() => {
    const entry = require.resolve('@kyeshmz/steamworks.ts')
    assert.ok(entry.includes(`${path.sep}app.asar${path.sep}`), `package resolved outside app.asar: ${entry}`)
    const dist = path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', '@kyeshmz', 'steamworks.ts', 'dist')
    for (const file of NATIVE_FILES[`${process.platform}-${process.arch}`]) {
        assert.ok(fs.existsSync(path.join(dist, file)), `${file} is not unpacked`)
    }
    assert.equal(require('@kyeshmz/steamworks.ts').isInitialized(), false)
    console.log(`ASAR package verified in Electron ${process.versions.electron} on ${process.platform}-${process.arch}`)
    app.exit(0)
}).catch(error => {
    console.error(error)
    app.exit(1)
})
