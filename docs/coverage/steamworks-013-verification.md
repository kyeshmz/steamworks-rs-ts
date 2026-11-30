# Steamworks 0.13.1 release verification

This historical Linux x64 check compared the 0.13.1-based addon with `steamworks.js@0.4.0`. The local candidate (SHA-256 `89c1226685a60c154e7d7cbb37e117c5513033758aed536674cbbfce47c6f531`) was also tested under the upstream dependency name in packaged Electron **44.9.2**.

| Check | Observed result |
|---|---|
| SDK identity | All seven tracked redistributables matched `steamworks-sys` 0.13.0. The tarball contained the Linux x64 release addon and SDK 1.64 library. |
| Rust, Node and TypeScript | Formatting, Clippy with warnings denied, all three Rust unit tests, release build, binding smoke tests and focused consumer typechecks passed. |
| Existing API | All 258 inspected root and native paths from the upstream npm package matched, including enum values and class members. A separate process using that original package confirmed persona flag bits, listener lifetime and legacy event payloads. |
| Client and dedicated server | The offline fixtures exercised actual native bindings for callbacks, keyboard, controller input, content, networking, stats, achievements, Timeline, Remote Play, server lists, and dedicated server lifecycle and networking. |
| Tickets | The same sequential calls passed against both addons. The candidate also passed all seven overlap cases, including reversed replies, late delivery after timeout, idempotent cancellation and malformed web-ticket lengths. |
| Packaged Electron with Valve library | The unchanged main-process adapter typechecked against the candidate. The packaged process loaded both native files from `app.asar.unpacked/node_modules/steamworks.js/dist/linux64`. |
| Packaged Electron with fixture SDK | The unchanged adapter's IPC handlers returned the expected identity, app ownership, stats, achievements and ticket values. An installed Chromium sandbox helper was used on this Linux host; sandboxing was not disabled. |
| Donor comparison | `pnpm parity:check` reproduced the [pinned ledger](parity-ledger.md). This checks surface inventory, not live behavior of every listed operation. |

See the [installation instructions](../../README.md#installation) and the [upstream changes and known API limitations](../steamworks-0.13.md). Windows, macOS, live Steam authentication, real multiplayer/relay traffic and visible overlay rendering were not tested in this run.
