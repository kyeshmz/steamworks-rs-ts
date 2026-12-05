// Builds are never notarized. Valve lists the last two entitlements for Steam on macOS: load
// Valve-signed libraries, and let Steam inject its overlay library. V8 needs JIT.
export const appEntitlements = [
    'com.apple.security.cs.allow-jit',
    'com.apple.security.cs.disable-library-validation',
    'com.apple.security.cs.allow-dyld-environment-variables',
]

// @electron/packager `osxSign` options for `-` (ad-hoc) or a Developer ID identity. Only the
// top-level bundle loads Steam; Electron's helper apps keep @electron/osx-sign's defaults.
export const osxSign = identity => ({
    identity,
    identityValidation: identity !== '-',
    optionsForFile: file => file.endsWith('.app') && !file.includes('.app/') ? { entitlements: appEntitlements } : {},
})
