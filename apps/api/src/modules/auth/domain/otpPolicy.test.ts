import { describe, expect, it } from 'vitest';
import { mailCeilingFor } from './otpPolicy.js';

describe('tope diario de correos por propósito', () => {
  it('registro y entrada dejan libre la reserva de recuperación', () => {
    expect(mailCeilingFor('signup', 100)).toBe(80);
    expect(mailCeilingFor('login', 100)).toBe(80);
  });

  it('la recuperación de contraseña llega al tope completo', () => {
    expect(mailCeilingFor('password_reset', 100)).toBe(100);
  });

  it('con un tope pequeño nunca deja a registro y entrada con más que el total', () => {
    expect(mailCeilingFor('signup', 1)).toBe(0);
    expect(mailCeilingFor('password_reset', 1)).toBe(1);
  });
});
