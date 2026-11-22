import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useRBAC } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import { panelPath, usePageTitle } from '@/shared/navigation';
import { DetailHeader, DetailStateView, Card, ContactRegistrationForm, useToast } from '@/shared/ui';
import { useCreateLead } from '../api/useCreateLead';
import { CONVERSATIONS_PATH } from '../api/conversations.constants';

/** Alta de contacto desde la bandeja como página propia; el formulario es el compartido de shared/ui. */
export const NewLeadPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useRBAC();
  const { showSuccess } = useToast();
  const createLead = useCreateLead();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canCreate = user?.role ? can(user.role, 'contacts:write') : false;

  usePageTitle(t('conversations.newLead.documentTitle', { app: t('common.appName') }));
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  if (!canCreate) {
    return (
      <DetailStateView
        state="forbidden"
        title={t('conversations.newLead.forbiddenTitle')}
        message={t('conversations.newLead.forbiddenDesc')}
        backFallback={CONVERSATIONS_PATH}
        backLabel={t('conversations.detail.backAria')}
        headingRef={headingRef}
        className={PAGE_WIDTH_CLASSES.form}
      />
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6 pb-20`}>
      <DetailHeader
        headingRef={headingRef}
        title={t('conversations.newLead.title')}
        backFallback={CONVERSATIONS_PATH}
        backLabel={t('conversations.detail.backAria')}
        subtitle={t('conversations.newLead.subtitle')}
      />

      <Card className="p-5">
        <ContactRegistrationForm
          onRegister={(data) => createLead.mutateAsync(data)}
          onRegistered={(contact) => {
            showSuccess(t('ui.contactForm.saved'));
            // Si el contacto ya escribió, su conversación aparece al filtrar por su id (no por teléfono).
            navigate(panelPath.conversationsOfContact(contact.id), { replace: true });
          }}
          onCancel={() => navigate(CONVERSATIONS_PATH)}
        />
      </Card>
    </div>
  );
};
