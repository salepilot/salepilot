/**
 * Resolver de imports para `eslint-plugin-boundaries`. Los imports del API son ESM con extensión `.js`
 * (`'./ports.js'` es `ports.ts`); este resolver, en JavaScript puro, los lleva a su archivo `.ts`.
 * Los paquetes (sin `.`) no se resuelven: las fronteras solo gobiernan el código propio.
 */
const fs = require('node:fs');
const path = require('node:path');

module.exports = {
  interfaceVersion: 2,
  resolve(source, file) {
    if (!source.startsWith('.')) return { found: false };
    const base = path.resolve(path.dirname(file), source);
    const candidates = [base.replace(/\.js$/, '.ts'), `${base}.ts`, path.join(base, 'index.ts')];
    const hit = candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    return hit ? { found: true, path: hit } : { found: false };
  },
};
