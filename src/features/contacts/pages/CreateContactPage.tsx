import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useSession } from '@/shared/session';
import { usePageTitle } from '@/shared/navigation';
import { can } from '@/shared/permissions';
import { DetailHeader, DetailStateView, Card, ContactRegistrationForm, useToast } from '@/shared/ui';
import { useCreateContact } from '../api/useContactMutations';
import { CONTACTS_PATH, contactDetailPath } from '../api/contacts.constants';

/** Alta de contacto como página propia (Page-level Master-Detail); el formulario es el compartido de shared/ui. */
export const CreateContactPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useSession();
  const { showSuccess } = useToast();
  const createContact = useCreateContact();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canCreate = can(user?.role, 'contacts:write');

  usePageTitle(t('contacts.create.documentTitle', { app: t('common.appName') }));
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  if (!canCreate) {
    return (
      <DetailStateView
        state="forbidden"
        title={t('contacts.create.forbiddenTitle')}
        message={t('contacts.create.forbiddenDesc')}
        backFallback={CONTACTS_PATH}
        backLabel={t('contacts.create.backAria')}
        headingRef={headingRef}
        className={PAGE_WIDTH_CLASSES.form}
      />
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6 pb-20`}>
      <DetailHeader
        headingRef={headingRef}
        title={t('contacts.create.title')}
        backFallback={CONTACTS_PATH}
        backLabel={t('contacts.create.backAria')}
        subtitle={t('contacts.create.subtitle')}
      />

      <Card className="p-5">
        <ContactRegistrationForm
          onRegister={(data) => createContact.mutateAsync(data)}
          onRegistered={(contact) => {
            showSuccess(t('ui.contactForm.saved'));
            navigate(contactDetailPath(contact.id), { replace: true });
          }}
          onCancel={() => navigate(CONTACTS_PATH)}
        />
      </Card>
    </div>
  );
};
