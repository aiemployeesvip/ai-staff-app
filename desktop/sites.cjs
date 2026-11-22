// The site list lives in src/data/sites.js (shared with the website).
// In development it's loaded straight from source; the installed app uses the copy that
// `npm run build:server` compiles to desktop/sites.data.cjs (src/ isn't shipped).
let mod;
try { mod = require('../src/data/sites.js'); } catch { mod = require('./sites.data.cjs'); }
module.exports = mod.SITES;
