// Bundle the whole server into one file and scramble it, so the shipped app doesn't contain readable
// source. Node built-ins and the few native deps (mongodb driver, playwright, mongodb-memory-server)
// stay external and load from node_modules at runtime. Output: build/server.mjs
import { build } from 'esbuild';
import JavaScriptObfuscator from 'javascript-obfuscator';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'build');
mkdirSync(OUT, { recursive: true });

// These have native/dynamic parts that don't bundle well -- keep them out of the bundle.
const external = ['mongodb', 'playwright-core', 'mongodb-memory-server-core', 'imapflow', 'mailparser', 'nodemailer', '@anthropic-ai/sdk', 'electron'];

// In the installed app, server.mjs / services.cjs live in resources/app/, while their dependencies live in
// resources/app.asar/node_modules. Plain `import 'mongodb'` searches upward from the file and never finds
// them, so load each one with a require() rooted at AI_STAFF_MODULES (set by desktop/main.cjs to the
// app.asar folder; Electron reads inside it and redirects to app.asar.unpacked). Unset = normal lookup.
const fromAppModules = {
  name: 'from-app-modules',
  setup(b) {
    const filter = new RegExp(`^(${external.filter((m) => m !== 'electron').map((m) => m.replace(/[/\\^$.*+?()[\]{}|-]/g, '\\$&')).join('|')})(/.*)?$`);
    b.onResolve({ filter }, (args) => ({ path: args.path, namespace: 'app-module' }));
    b.onLoad({ filter: /.*/, namespace: 'app-module' }, (args) => ({
      contents: `const { createRequire } = require('node:module');
const { join } = require('node:path');
const base = process.env.AI_STAFF_MODULES;
const req = base ? createRequire(join(base, 'package.json')) : require;
module.exports = req(${JSON.stringify(args.path)});`,
      loader: 'js',
    }));
  },
};

console.log('Bundling the server…');
const bundled = join(OUT, 'server.bundle.mjs');
await build({
  entryPoints: [join(ROOT, 'server/index.js')],
  bundle: true, platform: 'node', target: 'node20', format: 'esm',
  outfile: bundled, external: ['electron'], plugins: [fromAppModules], banner: { js: 'import{createRequire}from"node:module";const require=createRequire(import.meta.url);' }, legalComments: 'none', logLevel: 'warning',
  // The generic posting recipes and the TextNow page code are read at runtime from disk; keep them.
  loader: { '.json': 'json' },
});

console.log('Scrambling it…');
const code = readFileSync(bundled, 'utf8');
const obf = JavaScriptObfuscator.obfuscate(code, {
  compact: true, controlFlowFlattening: true, controlFlowFlatteningThreshold: 0.5,
  deadCodeInjection: false, stringArray: true, stringArrayThreshold: 0.6, stringArrayEncoding: ['base64'],
  identifierNamesGenerator: 'mangled', simplify: true, numbersToExpressions: false, selfDefending: false,
  // Must stay valid Node: don't touch globals/renames that break require or built-ins.
  renameGlobals: false, transformObjectKeys: false, unicodeEscapeSequence: false,
});
writeFileSync(join(OUT, 'server.mjs'), obf.getObfuscatedCode());
console.log('Wrote build/server.mjs (', Math.round(obf.getObfuscatedCode().length / 1024), 'KB )');

// The packaged desktop app (CommonJS) needs to start the database + AI browser, so bundle services too.
console.log('Bundling the launcher services…');
await build({
  entryPoints: [join(ROOT, 'scripts/services.mjs')],
  bundle: true, platform: 'node', target: 'node20', format: 'cjs',
  outfile: join(OUT, 'services.cjs'), external: ['electron'], plugins: [fromAppModules], legalComments: 'none', logLevel: 'warning',
});
console.log('Wrote build/services.cjs');

// The desktop app's site list lives in src/data/sites.js (ESM, shared with the website). The packaged
// app only ships desktop/**, so compile it to CommonJS next to desktop/sites.cjs.
console.log('Bundling the site list for the desktop app…');
await build({
  entryPoints: [join(ROOT, 'src/data/sites.js')],
  bundle: true, platform: 'node', target: 'node20', format: 'cjs',
  outfile: join(ROOT, 'desktop', 'sites.data.cjs'), legalComments: 'none', logLevel: 'warning',
});
console.log('Wrote desktop/sites.data.cjs');
