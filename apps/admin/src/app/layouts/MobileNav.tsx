import { useId, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Icon } from '@salepilot/ui';
import { useDismiss } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { DevOnlyBadge } from '@/shared/ui';
import type { CpSection } from '../router/routes.constants';
import { buildMobileItems, mobileMoreLinkClasses, mobileTabClasses } from './navigation.constants';

/** Barra inferior móvil (por debajo de `lg`): inicio y primeras secciones; el resto, en «Más». */
export const MobileNav = ({ sections }: { sections: readonly CpSection[] }) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  useDismiss(containerRef, moreOpen, () => setMoreOpen(false), moreButtonRef);

  const { bar, rest } = buildMobileItems(sections);
  const needsMore = rest.length > 0;

  return (
    <div ref={containerRef} className="relative shrink-0 border-t border-[var(--color-border)] bg-[var(--color-surface)] pb-[env(safe-area-inset-bottom)]">
      {moreOpen ? (
        <div
          id={panelId}
          className="absolute inset-x-0 bottom-full max-h-[60dvh] overflow-y-auto border-t border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-lg"
        >
          <ul className="grid grid-cols-2 gap-2">
            {rest.map((item) => (
              <li key={item.key}>
                {item.disabled ? (
                  <span
                    role="link"
                    aria-disabled="true"
                    className="flex min-h-11 cursor-not-allowed items-center gap-2 rounded-xl border border-[var(--color-border)] px-3 text-sm font-medium text-[var(--color-text-subtle)]"
                  >
                    <Icon name={item.icon} />
                    <span className="min-w-0 flex-1 truncate">{t(item.navKey)}</span>
                    <DevOnlyBadge />
                  </span>
                ) : (
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) => mobileMoreLinkClasses(isActive)}
                  >
                    <Icon name={item.icon} />
                    <span className="min-w-0 truncate">{t(item.navKey)}</span>
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <nav aria-label={t('nav.mobileLabel')}>
        <ul className="flex items-stretch">
          {bar.map((item) => (
            <li key={item.key} className="flex min-w-0 flex-1">
              {item.disabled ? (
                <span role="link" aria-disabled="true" className={`${mobileTabClasses(false)} w-full cursor-not-allowed opacity-60`}>
                  <Icon name={item.icon} />
                  <span className="max-w-full truncate">{t(item.navKey)}</span>
                  <span className="sr-only">{t('nav.devOnly')}</span>
                </span>
              ) : (
                <NavLink to={item.to} end={item.end} className={({ isActive }) => `${mobileTabClasses(isActive)} w-full`}>
                  <Icon name={item.icon} />
                  <span className="max-w-full truncate">{t(item.navKey)}</span>
                </NavLink>
              )}
            </li>
          ))}
          {needsMore ? (
            <li className="flex min-w-0 flex-1">
              <button
                ref={moreButtonRef}
                type="button"
                aria-expanded={moreOpen}
                aria-controls={panelId}
                aria-label={t('nav.openMore')}
                onClick={() => setMoreOpen((open) => !open)}
                className={`${mobileTabClasses(moreOpen)} w-full`}
              >
                <Icon name="Ellipsis" />
                <span className="max-w-full truncate">{t('nav.moreLabel')}</span>
              </button>
            </li>
          ) : null}
        </ul>
      </nav>
    </div>
  );
};
