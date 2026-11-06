import React, { useEffect } from 'react';
import { analytics } from '@/shared/analytics';
import { useConsent } from './useConsent';
import { CookieBanner } from '@/shared/ui/organisms/CookieBanner';
import { CookiePreferencesDialog } from '@/shared/ui/organisms/CookiePreferencesDialog';

export interface CookieConsentManagerProps {
  /** Enlace a la política de privacidad del sitio (opcional). */
  policyLink?: React.ReactNode;
}

/**
 * Conecta el aviso y las preferencias con el estado de consentimiento (patrón T6). Monta el aviso mientras no haya una
 * decisión vigente, el diálogo cuando se pide desde el pie, y mantiene la analítica apagada hasta que se permita.
 */
export const CookieConsentManager: React.FC<CookieConsentManagerProps> = ({ policyLink }) => {
  const consent = useConsent();

  useEffect(() => {
    analytics.setConsent(consent.choices.analytics);
  }, [consent.choices.analytics]);

  return (
    <>
      {consent.status === 'unknown' && !consent.preferencesOpen && (
        <CookieBanner
          onAcceptAll={consent.acceptAll}
          onRejectAll={consent.rejectAll}
          onConfigure={consent.openPreferences}
          {...(policyLink ? { policyLink } : {})}
        />
      )}
      <CookiePreferencesDialog
        isOpen={consent.preferencesOpen}
        choices={consent.choices}
        onClose={consent.closePreferences}
        onSave={consent.save}
        onAcceptAll={consent.acceptAll}
        onRejectAll={consent.rejectAll}
      />
    </>
  );
};
