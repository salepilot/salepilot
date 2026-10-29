import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Check } from 'lucide-react';
import { Input, Button } from '@/shared/ui';

interface SecretFieldProps {
  label: string;
  isSaved?: boolean;
  value?: string;
  onChange?: (val: string) => void;
  placeholder?: string;
  helpText?: string;
  disabled?: boolean;
}

export const SecretField: React.FC<SecretFieldProps> = ({
  label,
  isSaved = false,
  value = '',
  onChange,
  placeholder = 'Ingresa la clave o token secreto...',
  helpText = 'Por seguridad, las claves secretas guardadas nunca se muestran de nuevo en la pantalla.',
  disabled = false,
}) => {
  const [isEditing, setIsEditing] = useState(!isSaved);
  const [showText, setShowText] = useState(false);

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-gray-700">{label}</label>

      {!isEditing && isSaved ? (
        <div className="flex items-center justify-between p-3 bg-gray-50 border border-gray-200 rounded-xl">
          <div className="flex items-center gap-2 text-xs font-mono text-gray-600">
            <Lock size={14} className="text-green-600" />
            <span>•••••••••••••••• guardado</span>
            <span className="text-[10px] font-sans text-green-700 bg-green-100 px-2 py-0.5 rounded-full font-bold">
              Protegido
            </span>
          </div>
          {!disabled && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="text-xs py-1 px-2.5"
            >
              Cambiar Secreto
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative">
            <Input
              type={showText ? 'text' : 'password'}
              value={value}
              onChange={(e) => onChange && onChange(e.target.value)}
              placeholder={placeholder}
              disabled={disabled}
              className="pr-10 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => setShowText(!showText)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              aria-label={showText ? 'Ocultar secreto' : 'Mostrar secreto'}
            >
              {showText ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          {isSaved && (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(false)}
                className="text-xs py-1"
              >
                Cancelar
              </Button>
            </div>
          )}
        </div>
      )}

      {helpText && <p className="text-[11px] text-gray-500">{helpText}</p>}
    </div>
  );
};
