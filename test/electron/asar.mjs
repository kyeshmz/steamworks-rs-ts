// The addon and the Valve library it links against must stay side by side in app.asar.unpacked.
export const asar = { unpack: '*.{node,dll,dylib,so}' }

// Ship only the target's folder of the package's dist. On macOS, @electron/osx-sign signs every
// binary file in the app, including other platforms' libraries.
export const nativeFolder = (platform, arch) =>
    ({ win32: 'win64', darwin: 'osx', linux: arch === 'arm64' ? 'linuxarm64' : 'linux64' })[platform]
