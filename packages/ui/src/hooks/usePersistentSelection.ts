/* eslint-disable i18next/no-literal-string */
import { useState } from 'react';

export const usePersistentSelection = <T extends string>(
  storageKey: string | null,
  options: readonly T[],
  defaultValue: T,
): readonly [T, (value: T) => void] => {
  const [selectedValue, setSelectedValue] = useState<T>(() => {
    if (storageKey === null) return defaultValue;

    const storedValue = localStorage.getItem(storageKey);
    const validValue = options.find((option) => option === storedValue);
    if (validValue !== undefined) return validValue;

    if (storedValue !== null) localStorage.removeItem(storageKey);
    return defaultValue;
  });

  const selectValue = (value: T) => {
    if (!options.includes(value)) {
      throw new Error(`Invalid selection for local preference "${storageKey ?? 'disabled'}"`);
    }
    if (storageKey !== null) localStorage.setItem(storageKey, value);
    setSelectedValue(value);
  };

  return [selectedValue, selectValue] as const;
};
