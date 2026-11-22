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

// These have native/dynamic parts that don't bundle well -- keep them as normal requires.
const external = ['mongodb', 'playwright-core', 'mongodb-memory-server-core', 'imapflow', 'mailparser', 'nodemailer', '@anthropic-ai/sdk', 'electron'];

console.log('Bundling the server…');
const bundled = join(OUT, 'server.bundle.mjs');
await build({
  entryPoints: [join(ROOT, 'server/index.js')],
  bundle: true, platform: 'node', target: 'node20', format: 'esm',
  outfile: bundled, external, banner: { js: 'import{createRequire}from"node:module";const require=createRequire(import.meta.url);' }, legalComments: 'none', logLevel: 'warning',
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
  outfile: join(OUT, 'services.cjs'), external, legalComments: 'none', logLevel: 'warning',
});
console.log('Wrote build/services.cjs');
