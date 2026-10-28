import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { MASK_PLACEHOLDER } from './MaskedValue.constants';

interface MaskedValueProps {
  value: string;
  isMasked?: boolean;
  type?: 'phone' | 'email' | 'text';
}

export const MaskedValue: React.FC<MaskedValueProps> = ({ 
  value, 
  isMasked: initiallyMasked = true,
  type = 'text' 
}) => {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(!initiallyMasked);

  const getMaskedText = () => {
    if (isVisible) return value;

    if (type === 'phone') {
      const clean = value.replace(/\s/g, '');
      if (clean.length < 6) return '****';
      return `${clean.slice(0, 4)} **** **${clean.slice(-2)}`;
    }

    if (type === 'email') {
      const [user, domain] = value.split('@');
      if (!domain) return '****';
      return `${user.slice(0, 2)}****@${domain}`;
    }

    return MASK_PLACEHOLDER;
  };

  return (
    <div className="flex items-center gap-2">
      <span className={`transition-all duration-200 ${!isVisible ? 'text-[var(--color-text-subtle)] font-mono tracking-widest' : ''}`}>
        {getMaskedText()}
      </span>
      <IconButton
        icon={isVisible ? <EyeOff size={14} /> : <Eye size={14} />}
        variant="ghost"
        onClick={() => setIsVisible(!isVisible)}
        className="h-8 w-8 p-0 bg-[var(--color-surface-subtle)]"
        aria-label={isVisible ? t('common.hideValue') : t('common.showValue')}
      />
    </div>
  );
};
