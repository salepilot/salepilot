// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { icons } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Icon } from '@/shared/ui';
import { LANDING_ICONS } from '@/app/pages/landing/landingIcons.constants';
import { POLICY_ICONS } from '@/features/storefront/pages/productDetail.constants';

describe('Parte 6: iconos de la landing y constantes de iconos', () => {
  it.each([...Object.values(LANDING_ICONS), ...Object.values(POLICY_ICONS)])(
    'el nombre %s existe en lucide y se dibuja como icono decorativo',
    (name) => {
      expect(Object.keys(icons)).toContain(name);
      const { container } = render(<Icon name={name} />);
      expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    },
  );
});
