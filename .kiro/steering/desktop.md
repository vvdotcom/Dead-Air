---
inclusion: fileMatch
fileMatchPattern: "apps/desktop/**"
---

# Desktop shell rules (Electron)

Full requirements: `.kiro/specs/desktop-build/`. The short version:

- The desktop app is a **thin shell**. No game logic in `apps/desktop`. The game is the same Vite build as the web version, served from `app://game/`.
- **Security is not optional:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, one preload, a fixed list of IPC channels, deny new windows, navigation, permissions and every non-`app:` request. Validate every IPC argument in main (slot ids against `^(auto|slot-[1-3])$`, sizes, types) as if it came from a stranger.
- **Offline:** no network calls, no update checks, no telemetry, no remote fonts.
- **Files:** saves and settings live in `app.getPath('userData')`, never next to the exe. Write atomically (temp file, then rename) and keep a `.bak` of the previous version (see `saves.md`).
- **Look:** background `#120e0c` from the first frame, no white flash, whole-number scaling, black letterbox, no menu bar on Windows/Linux, the pixel-art icon from `games/dead-air/assets/icon/`.
- **Versions:** use the latest stable Electron and electron-builder at install time; check APIs with Context7. Don't copy Electron code from memory.
- **Builds:** Windows installers come from the CI Windows runner, not from a Mac or Linux laptop.
- Unsigned builds are fine for the hackathon; the README says how to get past SmartScreen and Gatekeeper.
