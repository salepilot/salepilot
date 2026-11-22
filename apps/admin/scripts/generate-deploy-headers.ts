import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { renderHeadersFile, renderNginxSnippet } from '../security/deploy.ts';
import { inlineScriptHashes } from '../security/html.ts';

/** Genera `dist/_headers` y `dist/security-headers.nginx.conf` a partir del `dist/index.html` ya compilado. */
const dist = path.resolve(import.meta.dirname, '../dist');
const hashes = inlineScriptHashes(readFileSync(path.join(dist, 'index.html'), 'utf8'));
writeFileSync(path.join(dist, '_headers'), renderHeadersFile(hashes));
writeFileSync(path.join(dist, 'security-headers.nginx.conf'), renderNginxSnippet(hashes));
