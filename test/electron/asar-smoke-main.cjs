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

// Windows reports loaded modules with the extended-length `\\?\` prefix, which realpath rejects.
const realpath = file => fs.realpathSync(file.replace(/^\\\\\?\\/, ''))

app.whenReady().then(() => {
    const entry = require.resolve('@kyeshmz/steamworks.ts')
    assert.ok(entry.includes(`${path.sep}app.asar${path.sep}`), `package resolved outside app.asar: ${entry}`)
    const dist = path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', '@kyeshmz', 'steamworks.ts', 'dist')
    const files = NATIVE_FILES[`${process.platform}-${process.arch}`]
    for (const file of files) {
        assert.ok(fs.existsSync(path.join(dist, file)), `${file} is not unpacked`)
    }
    assert.equal(require('@kyeshmz/steamworks.ts').isInitialized(), false)

    const loaded = process.report.getReport().sharedObjects
        .filter(file => /^steamworksjs\.|steam_api/i.test(path.basename(file)))
        .map(realpath)
    // dyld removes DYLD_* variables from processes it restricts, so the launcher names the library separately.
    const inserted = process.env.STEAMWORKS_EXPECT_INSERTED
    if (inserted) {
        assert.ok(loaded.includes(realpath(inserted)), `dyld did not insert ${inserted}`)
        console.log(`Inserted ${inserted} through DYLD_INSERT_LIBRARIES`)
    } else {
        // An inserted library with the same install name may satisfy the addon's dependency instead.
        for (const file of files) {
            assert.ok(loaded.includes(realpath(path.join(dist, file))), `${file} was not loaded from app.asar.unpacked`)
        }
    }
    console.log(`ASAR package verified in Electron ${process.versions.electron} on ${process.platform}-${process.arch}`)
    app.exit(0)
}).catch(error => {
    console.error(error)
    app.exit(1)
})
