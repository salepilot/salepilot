import React from 'react';
import { MessageSquare } from 'lucide-react';
import { IconButton } from '../../atoms/IconButton';
import { Icon } from '../../atoms/Icon';
import { useTranslation } from '@/shared/i18n';

interface AssistantLauncherProps {
  onClick: () => void;
  isOpen: boolean;
}

export const AssistantLauncher: React.FC<AssistantLauncherProps> = ({ onClick, isOpen }) => {
  const { t } = useTranslation();
  return (
    <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-[var(--z-sheet)] animate-bounce-in">
      <IconButton
        variant="primary"
        size="lg"
        onClick={onClick}
        aria-label={isOpen ? t('storefront.assistant.close') : t('storefront.assistant.open')}
        className="w-14 h-14 shadow-2xl ring-4 ring-white"
      >
        <Icon icon={MessageSquare} size="lg" aria-hidden="true" className={`transition-transform ${isOpen ? 'rotate-90' : ''}`} />
      </IconButton>
    </div>
  );
};
