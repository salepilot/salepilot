import { describe, expect, it } from 'vitest';
import { loadConfig } from './config/env.js';
import { describeStartupFailure } from './startupFailure.js';

describe('describeStartupFailure', () => {
  it('registra solo name y code, nunca el mensaje con hosts o URIs', () => {
    const error = Object.assign(new Error('connect ECONNREFUSED mongodb+srv://usuario:clave-secreta@cluster.interno.example:27017'), { code: 'ECONNREFUSED' });
    const text = describeStartupFailure(error);
    expect(text).toBe('No se pudo iniciar el servidor. name=Error code=ECONNREFUSED');
    for (const secret of ['clave-secreta', 'usuario', 'mongodb', 'interno.example', '27017']) expect(text).not.toContain(secret);
  });

  it('descarta un name o code con apariencia de dato sensible', () => {
    const error = Object.assign(new Error('x'), { name: 'mongodb://u:p@h', code: 'clave secreta con espacios' });
    expect(describeStartupFailure(error)).toBe('No se pudo iniciar el servidor.');
  });

  it('un valor que no es Error no filtra su contenido', () => {
    expect(describeStartupFailure('mongodb://u:p@h')).toBe('No se pudo iniciar el servidor.');
  });

  it('un fallo de configuración nombra la variable y no su valor', () => {
    let text = '';
    try {
      loadConfig({ NODE_ENV: 'development', MONGODB_URI: 'mongodb://usuario:clave-secreta@h', MONGODB_DB_NAME: 'd', JWT_PRIVATE_KEY: 'k', JWT_PUBLIC_KEY: 'k', CODE_HASH_SECRET: 'corto' });
    } catch (error) {
      text = describeStartupFailure(error);
    }
    expect(text).toContain('CODE_HASH_SECRET');
    expect(text).not.toContain('clave-secreta');
  });
});
