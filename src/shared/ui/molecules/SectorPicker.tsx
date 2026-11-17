import React, { useMemo } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from '@/shared/i18n';
import { SECTOR_LIST, type SectorId } from '@/shared/sectors';
import { OptionCardGroup } from '../commerce/molecules/OptionCardGroup';

interface SectorPickerProps {
  /** Prefijo de los ids de cada opción; cámbialo si hay más de un selector en la misma página. */
  name?: string;
  /** Registro de React Hook Form. Si no se entrega, funciona como controlado con `selectedValue` y `onSelect`. */
  register?: UseFormRegisterReturn;
  selectedValue?: SectorId | '' | null;
  onSelect?: (sector: SectorId) => void;
  isLoading?: boolean;
  error?: string | undefined;
}

/**
 * Selector del sector del negocio (lista cerrada de `SECTOR_PRESETS`). Ninguna opción viene preseleccionada:
 * elegir es opcional y no cambia nada por sí solo. Reutiliza `OptionCardGroup` (radios nativos).
 */
export const SectorPicker: React.FC<SectorPickerProps> = ({ name = 'sector', register, selectedValue, onSelect, isLoading = false, error }) => {
  const { t } = useTranslation();
  const options = useMemo(
    () => SECTOR_LIST.map((sector) => ({ id: sector.id, value: sector.id, title: t(sector.name), description: t(sector.description) })),
    [t],
  );

  return (
    <OptionCardGroup
      name={name}
      legend={t('sectors.legend')}
      options={options}
      {...(register ? { register } : { selectedValue: selectedValue ?? '' })}
      onSelect={(value) => {
        const sector = SECTOR_LIST.find((item) => item.id === value);
        if (sector) onSelect?.(sector.id);
      }}
      isLoading={isLoading}
      emptyMessage={t('sectors.empty')}
      loadingMessage={t('common.loading')}
      error={error}
    />
  );
};

// eslint-disable-next-line i18next/no-literal-string -- nombre del componente para las herramientas de desarrollo
SectorPicker.displayName = 'SectorPicker';
