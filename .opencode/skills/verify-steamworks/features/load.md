## Sub-features
Native loading and the public callback identifiers.

## How to get to it (user POV)
Load the built package with `require('.')`.

## Driving it with Node
Run `node -e "const s=require('.');require('node:assert/strict').equal(s.SteamCallback.PersonaStateChange,0);console.log('PersonaStateChange = 0')"` and retain stdout.

## Gotchas
Do not call `init` for the loader check. Operations that need a Steam client require separate integration evidence.

Install the tarball into an empty project and run `node -e "require('@kyeshmz/steamworks.ts')"` there to check the published layout. The [release workflow](../../../../.github/workflows/publish.yml) also checks Electron loading and compares the API with upstream.
