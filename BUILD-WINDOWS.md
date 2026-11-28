# Building the installer (.exe)

This makes a single Windows installer that customers run. The code inside is bundled and
obfuscated (optional; the source is open anyway).

## Build the installer
Run these on the OS you're building for (Windows for the .exe). Node 20+ required.

    npm install
    npm run dist:win        # Windows .exe  (or: npm run dist for the current OS)

The installer appears in `dist-installer/` (electron-builder's default `dist/` is renamed to avoid the web build).
Result: an NSIS installer the customer double-clicks. First run downloads the database (~180 MB, once).

## What the build does
- `npm run build:web`    → compiles the UI to `dist/` (static files, React compiled away)
- `npm run build:server` → bundles the whole backend into one obfuscated file `build/server.mjs`
                           (+ `build/services.cjs`). No readable server source ships.
- `electron-builder`     → packages Electron + the compiled UI + obfuscated server into the installer.

## Notes / not yet verified
- The .exe packaging (electron-builder) has only been configured, not built & run here. The first
  real Windows build may need small path fixes — build it, run it, and check the console window.
- The server's native parts (mongodb, playwright-core, …) are kept unpacked so the app can load them.
