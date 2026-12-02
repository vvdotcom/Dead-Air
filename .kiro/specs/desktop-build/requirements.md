# Requirements: desktop-build

Wrap the web build of DEAD AIR in Electron so players can download a Windows installer or a portable `.exe` (plus a macOS `.dmg` and a Linux AppImage) and play offline. The game code stays a normal Vite/Phaser web build; the desktop app is a thin shell in `apps/desktop/` that serves that build, stores saves on disk, and handles the window.

Source: `.kiro/steering/desktop.md`, `.kiro/specs/desktop-build/design.md`, `.kiro/specs/save-load/` (the save IPC). Icons and installer art: `games/dead-air/assets/icon/`.

## Introduction

Two builds come from one codebase:

- **Web:** `pnpm build:web` → `games/dead-air/dist/` (static files; hosted for the Devpost "try it" link).
- **Desktop:** `pnpm dist:win` / `dist:mac` / `dist:linux` → `apps/desktop/release/` (installers). CI builds all three on a version tag and attaches them to a GitHub Release.

## Requirement 1: one game build, two shells

1. THE SYSTEM SHALL build the game once with Vite using relative paths (`base: './'`), so the same `dist/` runs from a web host and inside Electron.
2. THE SYSTEM SHALL ship only runtime assets: no `assets/concept/`, no `*.wav` (OGG only), no `sprites/previews/`, no `*.gif`.
3. THE SYSTEM SHALL detect the desktop shell only through `window.deadair` (exposed by the preload); WHEN it is absent THE SYSTEM SHALL use the web behaviour (localStorage saves, browser fullscreen).
4. THE SYSTEM SHALL make no network requests in either build. All fonts, audio and images are local.

## Requirement 2: the desktop shell

1. WHEN the app starts THE SYSTEM SHALL serve the game from a custom `app://` protocol (standard, secure, fetch-enabled), not `file://`, so `fetch`, audio and JSON loading behave as on the web.
2. THE SYSTEM SHALL resolve every `app://` request inside the packaged game folder and SHALL reject any path that escapes it (`..`, absolute paths, encoded traversal) with 404.
3. THE SYSTEM SHALL create the window with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` and a preload script; SHALL deny new windows and any navigation away from `app://`; SHALL deny all permission requests; SHALL cancel any request whose scheme isn't `app:`, `data:`, `blob:` or `devtools:` (data and blob URLs are used for save thumbnails, exports and decoded media).
4. THE SYSTEM SHALL set a Content Security Policy that allows only `'self'` (`app:`), `data:` and `blob:` sources (no remote scripts, no `eval`; `worker-src 'self' blob:`).
5. THE SYSTEM SHALL allow audio to play without a click (`autoplay-policy=no-user-gesture-required`), so the title music starts on launch.
6. THE SYSTEM SHALL hold a single-instance lock; WHEN a second copy is launched THE SYSTEM SHALL focus the existing window and exit.
7. THE SYSTEM SHALL hide the menu bar on Windows and Linux and keep only the standard app menu (About, Quit) on macOS.
8. IF the renderer crashes or hangs THEN THE SYSTEM SHALL show "The tape snapped." with Reload and Quit, and write the reason to `<userData>/logs/main.log`.
9. THE SYSTEM SHALL open DevTools only when started with `--dev` or from `pnpm dev:desktop`.

## Requirement 3: window and scaling

1. WHEN the app first starts THE SYSTEM SHALL open a window whose content is the largest whole multiple of 1280×720 that fits the screen's work area (minimum 1×), centred, with background `#120e0c` and no white flash (`show` on `ready-to-show`).
2. THE SYSTEM SHALL keep the game at whole-number scales with black letterboxing (tech steering); WHEN the window is smaller than 1280×720 THE SYSTEM SHALL scale down to fit (the one allowed fractional case) and SHALL not let the window shrink below 640×360.
3. WHEN the player presses F11 or Alt+Enter (Ctrl+Cmd+F on macOS) or picks Fullscreen in Options THE SYSTEM SHALL toggle fullscreen.
4. THE SYSTEM SHALL remember fullscreen, window size and position in `settings.json` (see save-load) and restore them, falling back to defaults if the saved position is off-screen.
5. WHEN the window loses focus during play THE SYSTEM SHALL pause the game and mute audio, and resume on focus (option "Pause when unfocused", default on).

## Requirement 4: packaging

1. `pnpm dist:win` SHALL produce an NSIS installer (`DEAD AIR Setup <version>.exe`, per-user, choose install folder, Start-menu and desktop shortcuts, uninstaller) and a portable `DEAD AIR <version> Portable.exe`, both x64, using `assets/icon/icon.ico`, `installer-sidebar.bmp` and `installer-header.bmp`.
2. `pnpm dist:mac` SHALL produce a `.dmg` (universal or arm64 + x64) using `icon.icns` and `dmg-background.png`; `pnpm dist:linux` SHALL produce an AppImage.
3. THE SYSTEM SHALL name the app "DEAD AIR", set the version from the root `package.json`, and use one app id for all platforms.
4. THE SYSTEM SHALL pack the game into `app.asar`; the installer SHALL be under 150 MB.
5. THE SYSTEM SHALL not require code signing to build. IF signing variables are present in CI THEN THE SYSTEM SHALL sign; otherwise the README SHALL explain the Windows SmartScreen ("More info → Run anyway") and macOS ("right-click → Open") steps.
6. Uninstalling SHALL keep save files and settings (they live in user data, not the install folder) and SHALL never delete them. The README says where they are, so a player can delete them by hand.

## Requirement 5: release

1. WHEN a tag `v*` is pushed THE SYSTEM SHALL build Windows, macOS and Linux in GitHub Actions (one runner per OS), run the unit tests and the desktop smoke test, and attach the installers to a GitHub Release with SHA-256 checksums.
2. THE SYSTEM SHALL also publish the web build (GitHub Pages or itch.io HTML) from the same tag.
3. WHEN anything is pushed to the main branch THE SYSTEM SHALL build the Windows portable exe on the CI Windows runner and keep it as a workflow artifact for 14 days, so every milestone can be tried as an `.exe` without a release (building Windows installers on macOS/Linux needs Wine; don't).
4. THE SYSTEM SHALL show the version in small type on the title screen and in Options.

## Requirement 6: tests

1. A Playwright Electron smoke test SHALL launch the built app with a temporary user-data folder and reach the first scene (the Boot scene while only the workspace exists; the title screen once `menus` is done), with no console errors.
4. WHEN the `save-load` spec is done THE SYSTEM SHALL extend the smoke test: start a new game, reach Dusk, save to slot 1, quit, relaunch, load slot 1 and reach the same Dusk state.
2. Unit tests SHALL cover the `app://` path resolver (traversal cases) and the window-size calculation.
3. The smoke test SHALL take a screenshot of the first scene and fail if the canvas is blank or white.
