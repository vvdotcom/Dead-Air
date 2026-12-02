# Design notes: desktop-build

Draft from the planning pass. Kiro owns the final design: check every Electron and electron-builder API against the installed version with Context7 before using it, and update this file where it differs.

## Layout

```
apps/desktop/
  package.json            name "@dead-air/desktop", main "dist/main.js", devDeps electron + electron-builder (latest stable at install time)
  electron-builder.yml    packaging config (below)
  src/
    main.ts               app lifecycle, window, protocol, security, menus, crash handling
    protocol.ts           app:// handler + resolveInside(root, url) (pure, unit-tested)
    window-size.ts        bestWindowSize(workArea) and fitScale(w, h) (pure, unit-tested)
    saves.ts              save/settings IPC handlers (see save-load design)
    preload.ts            contextBridge.exposeInMainWorld('deadair', { platform, version, saves, settings, window })
    log.ts                append-only log to <userData>/logs/main.log, rotate at 1 MB
  test/
    protocol.test.ts  window-size.test.ts  saves.test.ts
    smoke.e2e.ts          Playwright _electron.launch
```

The game build (`games/dead-air/dist/`) is copied into the app as `game/` by an `extraMetadata`/`files` rule, not imported.

## Startup sequence

1. `app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')`.
2. `protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])` before `ready`.
3. `app.requestSingleInstanceLock()`; on `second-instance` focus the window.
4. On `ready`: register the `app` handler (`protocol.handle`), set the CSP header on every response, set `session.setPermissionRequestHandler` → deny, `webRequest.onBeforeRequest` → cancel anything that isn't `app:`, `data:`, `blob:` or `devtools:`.
5. Read `settings.json`; compute the window size with `bestWindowSize(screen.getPrimaryDisplay().workAreaSize)`; create the `BrowserWindow` (`show: false`, `backgroundColor: '#120e0c'`, `useContentSize: true`, `minWidth: 640`, `minHeight: 360`, `autoHideMenuBar: true`, icon).
6. `win.loadURL('app://game/index.html')`; `ready-to-show` → restore fullscreen → `show()`.

`protocol.ts`:

```ts
// Pure: returns an absolute path inside root, or null.
export function resolveInside(root: string, requestUrl: string): string | null
```

Decode the URL path once, normalise, reject anything absolute or containing `..` after normalisation, join with root, then check `path.relative(root, joined)` doesn't start with `..`. Map `/` to `index.html`. Serve with `net.fetch(pathToFileURL(file))`, MIME from the extension (`.ogg` → `audio/ogg`, `.json`, `.png`, `.js`, `.css`, `.html`, `.woff2`, `.fnt`/`.xml`).

## Preload API (the only bridge)

```ts
window.deadair = {
  platform: 'desktop', version: string,
  saves:    { list(), read(slot), write(slot, envelope), remove(slot), exportTo(slot), importFrom(), openFolder() },
  settings: { read(), write(settings) },
  window:   { toggleFullscreen(), isFullscreen(), onFocusChange(cb) },
}
```

Every function is `ipcRenderer.invoke` on a fixed channel. Nothing else from Node or Electron reaches the page. The game's `SaveStore` (kit) picks `DesktopSaveStore` when `window.deadair` exists, else `LocalStorageSaveStore`.

## Scaling

The game canvas is 1280×720. `fitScale(w, h) = w >= 1280 && h >= 720 ? Math.floor(Math.min(w / 1280, h / 720)) : Math.min(w / 1280, h / 720)`. Use Phaser's scale manager in `NONE` mode and set the canvas CSS size yourself on resize, centred on black. Same code on the web.

## electron-builder.yml (starting point)

```yaml
appId: io.github.deadair.game
productName: DEAD AIR
directories: { output: release, buildResources: build }
files:
  - dist/**
  - from: ../../games/dead-air/dist
    to: game
    filter: ["**/*", "!**/*.wav", "!**/concept/**", "!**/previews/**", "!**/*.gif", "!**/*.map"]
asar: true
win:
  icon: ../../games/dead-air/assets/icon/icon.ico
  target: [ { target: nsis, arch: [x64] }, { target: portable, arch: [x64] } ]
nsis:
  oneClick: false
  perMachine: false
  allowToChangeInstallationDirectory: true
  createDesktopShortcut: true
  installerSidebar: ../../games/dead-air/assets/icon/installer-sidebar.bmp
  installerHeader: ../../games/dead-air/assets/icon/installer-header.bmp
  deleteAppDataOnUninstall: false   # saves are never deleted by the uninstaller
portable: { artifactName: "${productName} ${version} Portable.exe" }
mac:
  icon: ../../games/dead-air/assets/icon/icon.icns
  category: public.app-category.games
  target: [ { target: dmg, arch: [universal] } ]
dmg: { background: ../../games/dead-air/assets/icon/dmg-background.png, window: { width: 540, height: 380 } }
linux: { icon: ../../games/dead-air/assets/icon/icon.png, category: Game, target: [AppImage] }
```

Check every key with Context7 (electron-builder changes option names between majors). Building the Windows installer on macOS/Linux needs Wine; use the CI Windows runner instead.

## Scripts (root `package.json`)

| Script | Does |
|---|---|
| `dev` | Vite dev server for the game (web) |
| `dev:desktop` | Vite dev server + Electron loading `http://localhost:5173` (dev only; release always uses `app://`) |
| `build:web` | `vite build` the game → `games/dead-air/dist` |
| `build:desktop` | `build:web`, compile `apps/desktop/src` → `apps/desktop/dist` |
| `dist:win` / `dist:mac` / `dist:linux` | `build:desktop` then `electron-builder --win` / `--mac` / `--linux` |
| `test:desktop` | unit tests + Playwright Electron smoke test |

## CI: `.github/workflows/release.yml`

Two workflows. `ci.yml` on every push to `main`: tests on Ubuntu, plus `pnpm build:desktop && electron-builder --win portable` on `windows-latest`, uploaded with `actions/upload-artifact` (14-day retention): the early `.exe`. `release.yml`: matrix `windows-latest`, `macos-latest`, `ubuntu-latest`; on `push: tags: ['v*']`. Steps: checkout, pnpm + Node LTS with cache, `pnpm i --frozen-lockfile`, `pnpm test`, `pnpm dist:<os>`, `pnpm test:desktop` (Linux under `xvfb-run`), write `SHA256SUMS.txt`, upload to the Release. A second job builds the web version and deploys it to GitHub Pages.

## Things that commonly break (check them early)

- Paths: anything absolute (`/assets/...`) breaks under `app://game/`. Vite `base: './'` and Phaser loader `setBaseURL('')` with relative keys.
- Audio: Phaser's WebAudio needs the autoplay switch above; OGG plays in Electron's Chromium.
- localStorage under `app://`: works once the scheme is standard + secure, but desktop saves go to files anyway.
- Fonts: bundle the bitmap fonts; no Google Fonts.
- Window size on 1366×768 laptops: the work area is under 1280×720 + chrome, so the first launch must fall back to the scale-down case.
