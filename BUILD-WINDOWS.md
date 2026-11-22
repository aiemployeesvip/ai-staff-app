# Building the installer (.exe)

This makes a single Windows installer that customers run. The code inside is bundled and
obfuscated, and the app won't run without a license key you issue.

## Issue license keys (on your computer only)
Your signing keys live in `~/ai-staff-license-keys/` (private-key.pem must NEVER be shared or shipped).

    node scripts/make-license.mjs --name "Customer Name" --email them@example.com
    node scripts/make-license.mjs --name "30-day trial" --days 30
    node scripts/make-license.mjs --name "One PC only" --machine <id shown in their app>

Copy the printed key and send it to the customer. They paste it on the app's unlock screen.
A fresh install also gets a 14-day free trial automatically (set LICENSE_REQUIRED=strict to turn that off).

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
