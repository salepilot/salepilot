import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './env.js';

const VALID = {
  NODE_ENV: 'development',
  MONGODB_URI: 'mongodb://usuario:clave-secreta@localhost:27017',
  MONGODB_DB_NAME: 'salepilot_test',
  JWT_PRIVATE_KEY: 'llave-privada-de-prueba',
  JWT_PUBLIC_KEY: 'llave-publica-de-prueba',
  CODE_HASH_SECRET: 'secreto-de-prueba-de-al-menos-32-caracteres',
};

describe('loadConfig', () => {
  it('acepta las variables mínimas y aplica los valores por defecto', () => {
    const config = loadConfig(VALID);
    expect(config.PORT).toBe(8080);
    expect(config.HOST).toBe('0.0.0.0');
    expect(config.LOG_LEVEL).toBe('info');
    expect(config.MONGODB_MAX_POOL_SIZE).toBe(10);
    expect(() => loadConfig({ ...VALID, NODE_ENV: undefined })).toThrow(/NODE_ENV/);
  });

  it('convierte a número los valores de texto del entorno', () => {
    const config = loadConfig({ ...VALID, PORT: '3001', MONGODB_MAX_POOL_SIZE: '5' });
    expect(config.PORT).toBe(3001);
    expect(config.MONGODB_MAX_POOL_SIZE).toBe(5);
  });

  it('el modelo de lenguaje es opcional, tiene valores por defecto y rechaza un nombre de modelo inválido', () => {
    const config = loadConfig(VALID);
    expect(config.GEMINI_API_KEY).toBeUndefined();
    expect([config.GEMINI_MODEL, config.LLM_TIMEOUT_MS, config.LLM_RETRIES, config.LLM_MAX_OUTPUT_TOKENS]).toEqual(['gemini-3.5-flash-lite', 20_000, 1, 1024]);
    expect(loadConfig({ ...VALID, GEMINI_API_KEY: 'clave', GEMINI_MODEL: 'gemini-2.0-flash' }).GEMINI_API_KEY).toBe('clave');
    expect(captureConfigError({ ...VALID, GEMINI_MODEL: 'modelo con espacios/../' }).invalidKeys).toEqual(['GEMINI_MODEL']);
    expect(captureConfigError({ ...VALID, LLM_TIMEOUT_MS: '10' }).invalidKeys).toEqual(['LLM_TIMEOUT_MS']);
  });

  it('la cuenta de Wompi de la plataforma va completa o no va, y la llave pública fija el modo', () => {
    const platform = { WOMPI_PLATFORM_PUBLIC_KEY: 'pub_test_abc123', WOMPI_PLATFORM_INTEGRITY_SECRET: 'integridad-secreta', WOMPI_PLATFORM_EVENTS_SECRET: 'eventos-secreto' };
    expect(loadConfig(VALID).WOMPI_PLATFORM_PUBLIC_KEY).toBeUndefined();
    expect(loadConfig({ ...VALID, ...platform }).WOMPI_PLATFORM_PUBLIC_KEY).toBe('pub_test_abc123');
    expect(captureConfigError({ ...VALID, WOMPI_PLATFORM_PUBLIC_KEY: 'pub_test_abc123' }).invalidKeys).toEqual(['WOMPI_PLATFORM_INTEGRITY_SECRET', 'WOMPI_PLATFORM_EVENTS_SECRET']);
    expect(captureConfigError({ ...VALID, ...platform, WOMPI_PLATFORM_PUBLIC_KEY: 'no_es_una_llave' }).invalidKeys).toEqual(['WOMPI_PLATFORM_PUBLIC_KEY']);
  });

  it('falla rápido y nombra cada variable que falta', () => {
    const error = captureConfigError({});
    expect(error.invalidKeys).toEqual(expect.arrayContaining(['MONGODB_URI', 'MONGODB_DB_NAME']));
    expect(error.message).toContain('MONGODB_URI');
  });

  it('rechaza valores fuera de rango o de tipo incorrecto', () => {
    expect(captureConfigError({ ...VALID, PORT: 'abc' }).invalidKeys).toContain('PORT');
    expect(captureConfigError({ ...VALID, PORT: '70000' }).invalidKeys).toContain('PORT');
    expect(captureConfigError({ ...VALID, MONGODB_MAX_POOL_SIZE: '0' }).invalidKeys).toContain('MONGODB_MAX_POOL_SIZE');
    expect(captureConfigError({ ...VALID, MONGODB_MAX_POOL_SIZE: '500' }).invalidKeys).toContain('MONGODB_MAX_POOL_SIZE');
    expect(captureConfigError({ ...VALID, LOG_LEVEL: 'ruidoso' }).invalidKeys).toContain('LOG_LEVEL');
  });

  it('rechaza variables vacías', () => {
    expect(captureConfigError({ ...VALID, MONGODB_URI: '' }).invalidKeys).toContain('MONGODB_URI');
  });

  it('nunca incluye los valores (secretos) en el mensaje de error', () => {
    const error = captureConfigError({ ...VALID, PORT: 'abc' });
    expect(error.message).not.toContain('clave-secreta');
    expect(error.message).not.toContain('abc');
    expect(JSON.stringify(error.invalidKeys)).not.toContain('clave-secreta');
  });
});

function captureConfigError(source: NodeJS.ProcessEnv): ConfigError {
  try {
    loadConfig(source);
  } catch (error) {
    if (error instanceof ConfigError) {
      return error;
    }
    throw error;
  }
  throw new Error('Se esperaba un ConfigError');
}
