import React, { forwardRef, useState } from 'react';
import { Icon } from '../atoms/Icon';
import { Input, type InputProps } from '../atoms/Input';
import { IconButton } from './IconButton';
import { useTranslation } from '@/shared/i18n';

export type PasswordInputProps = Omit<InputProps, 'type' | 'endIcon' | 'startIcon'>;

/**
 * Campo de contraseña con botón de mostrar u ocultar (solo icono, 44×44, `aria-pressed` y etiqueta accesible).
 * Es el único lugar donde se alterna el tipo del campo: las pantallas no arman su propio `showPassword`.
 * El valor lo gobierna quien lo usa (RHF `register`); aquí solo cambia cómo se ve.
 */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(({ disabled, ...props }, ref) => {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);
  const label = isVisible ? t('ui.passwordInput.hide') : t('ui.passwordInput.show');

  return (
    <Input
      {...props}
      ref={ref}
      disabled={disabled}
      type={isVisible ? 'text' : 'password'}
      endIcon={
        <IconButton
          variant="ghost"
          onClick={() => setIsVisible((current) => !current)}
          aria-label={label}
          title={label}
          aria-pressed={isVisible}
          disabled={disabled}
        >
          <Icon name={isVisible ? 'EyeOff' : 'Eye'} size={18} />
        </IconButton>
      }
    />
  );
});
