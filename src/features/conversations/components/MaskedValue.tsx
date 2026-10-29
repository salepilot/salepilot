import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { IconButton } from '@/shared/ui';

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
  const [isVisible, setIsVisible] = useState(!initiallyMasked);

  const getMaskedText = () => {
    if (isVisible) return value;

    if (type === 'phone') {
      // Show first 4 and last 2, mask middle
      const clean = value.replace(/\s/g, '');
      if (clean.length < 6) return '****';
      return `${clean.slice(0, 4)} **** **${clean.slice(-2)}`;
    }

    if (type === 'email') {
      const [user, domain] = value.split('@');
      if (!domain) return '****';
      return `${user.slice(0, 2)}****@${domain}`;
    }

    return '••••••••';
  };

  return (
    <div className="flex items-center gap-2 group">
      <span className={`transition-all duration-200 ${!isVisible ? 'text-gray-400 font-mono tracking-widest' : ''}`}>
        {getMaskedText()}
      </span>
      <IconButton
        icon={isVisible ? <EyeOff size={14} /> : <Eye size={14} />}
        variant="ghost"
        onClick={() => setIsVisible(!isVisible)}
        className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity bg-gray-100/50 hover:bg-gray-200"
        aria-label={isVisible ? 'Ocultar' : 'Mostrar'}
      />
    </div>
  );
};
