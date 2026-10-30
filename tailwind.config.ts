import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      spacing: {
        'space-1': 'var(--space-1)',
        'space-2': 'var(--space-2)',
        'space-3': 'var(--space-3)',
        'space-4': 'var(--space-4)',
        'space-6': 'var(--space-6)',
        'space-8': 'var(--space-8)',
        'space-12': 'var(--space-12)',
        // Responsive & Fluid Spacing Tokens
        'layout-gutter': 'var(--space-layout-gutter)',
        'section': 'var(--space-section-gap)',
        'surface': 'var(--space-surface-inset)',
        // Semantic Stacks & Inlines
        'stack-xs': 'var(--space-stack-xs)',
        'stack-sm': 'var(--space-stack-sm)',
        'stack-md': 'var(--space-stack-md)',
        'stack-lg': 'var(--space-stack-lg)',
        'stack-xl': 'var(--space-stack-xl)',
        'inline-tight': 'var(--space-inline-tight)',
        'inline-normal': 'var(--space-inline-normal)',
        'inline-loose': 'var(--space-inline-loose)',
        // Numeric aliases that resolve to the design system CSS variables
        1: 'var(--space-1)',
        2: 'var(--space-2)',
        3: 'var(--space-3)',
        4: 'var(--space-4)',
        6: 'var(--space-6)',
        8: 'var(--space-8)',
        12: 'var(--space-12)',
      },
    },
  },
  plugins: [],
};

export default config;
