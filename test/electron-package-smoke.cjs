const assert = require('node:assert/strict')
const path = require('node:path')
const { createRequire } = require('node:module')
const { app } = require('electron')
const verify = require('./package-smoke')

app.whenReady().then(async () => {
    assert.equal(process.type, 'browser')
    assert.equal(process.platform, process.env.EXPECTED_PLATFORM)
    assert.equal(process.arch, process.env.EXPECTED_ARCH)
    const consumerRequire = createRequire(path.resolve(process.argv[2], 'package.json'))
    assert.equal(consumerRequire('@kyeshmz/steamworks.ts').isInitialized(), false)
    await verify(path.dirname(consumerRequire.resolve('@kyeshmz/steamworks.ts/package.json')))
    console.log(`Electron ${process.versions.electron} verified the package on ${process.platform}-${process.arch}`)
    app.exit(0)
}).catch(error => {
    console.error(error)
    app.exit(1)
})
