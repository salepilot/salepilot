import { describe, expect, it } from 'vitest';
import { cleanProfileName, isTrustedMediaUrl } from './rules.js';

const GRAPH = 'https://graph.facebook.com/v21.0';

describe('direcciones de archivos de Meta', () => {
  it('solo se visitan las de dominios de Meta por https o las del host de la Graph API configurada', () => {
    for (const url of ['https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1', 'https://scontent.xx.fbcdn.net/v/t1/foto.jpg', 'https://cdn.facebook.com/x', 'https://scontent.cdninstagram.com/v/x', 'https://mmg.whatsapp.net/d/x', 'https://graph.facebook.com/v21.0/123']) {
      expect(isTrustedMediaUrl(url, GRAPH), url).toBe(true);
    }
    expect(isTrustedMediaUrl('http://127.0.0.1:4010/mediafiles/m1', 'http://127.0.0.1:4010')).toBe(true);
  });

  it('rechaza otros hosts, http, direcciones internas, credenciales en la dirección y texto que no es una dirección', () => {
    for (const url of [
      'https://atacante.example/foto.png',
      'https://fbsbx.com.atacante.example/x',
      'https://notfbcdn.net/x',
      'http://lookaside.fbsbx.com/x',
      'http://169.254.169.254/latest/meta-data',
      'https://usuario:clave@lookaside.fbsbx.com/x',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'no es una dirección',
      '',
    ]) {
      expect(isTrustedMediaUrl(url, GRAPH), url).toBe(false);
    }
    expect(isTrustedMediaUrl('https://lookaside.fbsbx.com/x', 'no es una dirección')).toBe(false);
  });
});

describe('nombre del perfil de Meta', () => {
  it('queda limpio, sin caracteres de control y de máximo 80 caracteres; lo vacío no sirve', () => {
    expect(cleanProfileName('  Laura   Gómez\u0007 ')).toBe('Laura Gómez');
    expect(cleanProfileName('A​na')).toBe('A na');
    expect(cleanProfileName('x'.repeat(200))).toHaveLength(80);
    expect(cleanProfileName('   ')).toBeNull();
    expect(cleanProfileName('\u0001\u0002')).toBeNull();
    expect(cleanProfileName(null)).toBeNull();
    expect(cleanProfileName(undefined)).toBeNull();
  });
});
