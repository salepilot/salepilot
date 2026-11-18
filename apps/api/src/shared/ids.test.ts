import { describe, expect, it } from 'vitest';
import { newId } from './ids.js';

describe('newId', () => {
  it('antepone el prefijo y usa un ULID de 26 caracteres', () => {
    expect(newId('usr')).toMatch(/^usr_[0-9A-HJKMNP-TV-Z]{26}$/);
  });

  it('no repite ids en una ráfaga', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => newId('req')));
    expect(ids.size).toBe(1000);
  });
});
