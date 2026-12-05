# Packaging Electron apps

The addon (`steamworksjs.*.node`) loads Valve's Steam library from its own directory. Keep both files outside `app.asar`, together.

Electron loads a `.node` file that is packed in `app.asar` from a temporary copy. The Steam library is not copied with it, so loading fails. Unpacking only `*.node` files fails the same way, because the Steam library stays in the archive.

## Unpack rules

| Tool | Setting |
|---|---|
| [`@electron/packager`](https://github.com/electron/packager) | `asar: { unpack: '*.{node,dll,dylib,so}' }` |
| [Electron Forge](https://www.electronforge.io/) | `packagerConfig.asar.unpack`, with the same pattern. Forge's `AutoUnpackNativesPlugin` unpacks only `**/*.node`; it adds that pattern to yours. |
| [electron-builder](https://www.electron.build/) | `asarUnpack: ['node_modules/@kyeshmz/steamworks.ts/dist/**']`. Use the installed dependency name if you chose an alias. |

The [example build](../test/electron/build.mjs) and [CI app](../test/electron/asar-smoke.mjs) share the `@electron/packager` setting in [`asar.mjs`](../test/electron/asar.mjs). They copy only the target platform's `dist` folder. On macOS, `@electron/osx-sign` signs every binary file in the app, so this keeps it from processing the Linux and Windows libraries. CI does not run electron-builder.

These are the errors on Linux x64 when the rule is missing:

| `asar` setting | Result |
|---|---|
| `true` (nothing unpacked) | `libsteam_api.so: cannot open shared object file: No such file or directory` |
| `{ unpack: '**/{.**,**}/**/*.node' }` (Forge's plugin) | `libsteam_api.so: cannot open shared object file: No such file or directory` |

Upstream reports of the same failure on Windows include [#75](https://github.com/ceifa/steamworks.js/issues/75), [#153](https://github.com/ceifa/steamworks.js/issues/153) and [#156](https://github.com/ceifa/steamworks.js/issues/156).

## macOS signing

This project never notarizes builds, and these docs do not cover notarization. Valve's [Platforms](https://partner.steamgames.com/doc/store/application/platforms) page says Steam requires new macOS applications to be notarized by Apple.

Sign with the hardened runtime and give the app bundle the two entitlements Valve lists for Steam on macOS:

| Entitlement | Why |
|---|---|
| [`com.apple.security.cs.disable-library-validation`](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.disable-library-validation) | Library validation loads only libraries signed by Apple or by the app's own team. Steam's overlay library is signed by Valve. |
| [`com.apple.security.cs.allow-dyld-environment-variables`](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.allow-dyld-environment-variables) | Steam injects the overlay library through dyld environment variables, which the hardened runtime otherwise ignores. |

Electron's main process also needs `com.apple.security.cs.allow-jit`. Keep any other entitlements your app needs, such as `com.apple.security.device.audio-input` for microphone access. Do not set `com.apple.security.app-sandbox`; Valve says Steam is not compatible with it.

With `@electron/packager` or Electron Forge's `packagerConfig`, set these on the top-level bundle only, as [`mac-sign.mjs`](../test/electron/mac-sign.mjs) does:

```js
osxSign: {
    optionsForFile: file => file.endsWith('.app') && !file.includes('.app/')
        ? { entitlements: [
            'com.apple.security.cs.allow-jit',
            'com.apple.security.cs.disable-library-validation',
            'com.apple.security.cs.allow-dyld-environment-variables',
        ] }
        : {},
},
```

Electron's helper apps keep `@electron/osx-sign`'s defaults. With electron-builder, put the same keys in the plist named by `mac.entitlements`. To sign the example, set `STEAMWORKS_EXAMPLE_SIGN_IDENTITY` to `-` for an ad-hoc signature, or to a Developer ID identity, before `pnpm --dir test/electron run build`.

## What CI checks

The `Packed addon` jobs that use Node 22 run [`asar-smoke.mjs`](../test/electron/asar-smoke.mjs) against the release tarball on Windows x64 and Windows x64 on ARM64, macOS Intel, Apple Silicon and Rosetta, and Linux x64 and ARM64. It packages a minimal app with the unpack rule above and launches it without initializing Steam. The app fails unless the addon and Steam library were loaded from `app.asar.unpacked`.

On macOS, the app is signed ad-hoc with the entitlements above, and the job fails unless `codesign --verify --deep --strict` passes. The app then starts a second time with `DYLD_INSERT_LIBRARIES` set to the npm package's `libsteam_api.dylib`. That library stands in for Steam's overlay library: it is signed by Valve's team, not the app's, and it is injected the way Steam injects its overlay. The check fails unless dyld loads it. The job summary records the CPU architectures of the executable, addons and `libsteam_api.dylib`, the npm package's original dylib signature, and the signatures and entitlements in the packaged app. Developer ID signing is not tested.

The npm package's `libsteam_api.dylib` is a universal (x86_64 and arm64) binary. Valve signs it with Team ID `MXGJJ98X76` and the hardened runtime. `@electron/osx-sign` replaces that signature with the app's own, and it signs both addons the same way. `dist/osx` holds both addons, so the app ships `steamworksjs.darwin-arm64.node` and `steamworksjs.darwin-x64.node`; the loader picks the one that matches the process.

## Comparing a macOS launch through Steam

CI cannot launch a game through the Steam client; its injection launch is a stand-in. On a Mac with a signed-in Steam client, build the example with a signature, then record the same facts for a direct launch and a Steam launch:

1. Record `uname -m` and `lipo -archs` for the app executable, `steamworksjs.darwin-*.node` and `libsteam_api.dylib`.
2. Record `codesign --verify --deep --strict --verbose=2 <app>` and `codesign -d --entitlements - <app>`.
3. Open the app directly. It should show your persona name.
4. In Steam, choose **Games > Add a Non-Steam Game to My Library**, add the app, and start it from the library. It should show your persona name, and **activate overlay** should open the overlay.
5. If either launch fails, record the crash report from `~/Library/Logs/DiagnosticReports` and `log show --last 5m --predicate 'process == "<name>"'`.

Related upstream reports: [#120](https://github.com/ceifa/steamworks.js/issues/120), [#123](https://github.com/ceifa/steamworks.js/issues/123) and [#194](https://github.com/ceifa/steamworks.js/issues/194).
