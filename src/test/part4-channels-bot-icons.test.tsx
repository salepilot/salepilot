// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChannelTypeIcon } from '@/features/channels/components/channelIcons';

describe('Parte 4: iconografía de canales', () => {
  it.each(['whatsapp', 'instagram', 'messenger', 'webchat', 'web_chat'] as const)(
    'el icono del canal %s es decorativo',
    (type) => {
      const { container } = render(<ChannelTypeIcon type={type} />);
      const svg = container.querySelector('svg');
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
    },
  );
});
