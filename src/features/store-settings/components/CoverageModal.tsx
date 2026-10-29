import React, { useState } from 'react';
import { Search, Check, MapPin, X } from 'lucide-react';
import { Dialog, Input, Button } from '@/shared/ui';
import { COLOMBIA_DIVIPOLA } from '../model/divipola';

interface CoverageModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDepartments: string[];
  selectedMunicipalities: string[];
  onConfirm: (departments: string[], municipalities: string[]) => void;
}

export const CoverageModal: React.FC<CoverageModalProps> = ({
  isOpen,
  onClose,
  selectedDepartments,
  selectedMunicipalities,
  onConfirm,
}) => {
  const [search, setSearch] = useState('');
  const [tempDepts, setTempDepts] = useState<string[]>(selectedDepartments);
  const [tempMunis, setTempMunis] = useState<string[]>(selectedMunicipalities);

  // Sync state when opened
  React.useEffect(() => {
    setTempDepts(selectedDepartments);
    setTempMunis(selectedMunicipalities);
  }, [selectedDepartments, selectedMunicipalities, isOpen]);

  const toggleDepartment = (deptCode: string) => {
    const isSelected = tempDepts.includes(deptCode);
    const dept = COLOMBIA_DIVIPOLA.find((d) => d.code === deptCode);
    const deptMuniCodes = dept ? dept.municipalities.map((m) => m.code) : [];

    if (isSelected) {
      setTempDepts(tempDepts.filter((c) => c !== deptCode));
      setTempMunis(tempMunis.filter((c) => !deptMuniCodes.includes(c)));
    } else {
      setTempDepts([...tempDepts, deptCode]);
      setTempMunis(Array.from(new Set([...tempMunis, ...deptMuniCodes])));
    }
  };

  const toggleMunicipality = (muniCode: string, deptCode: string) => {
    const isSelected = tempMunis.includes(muniCode);
    if (isSelected) {
      setTempMunis(tempMunis.filter((c) => c !== muniCode));
    } else {
      setTempMunis([...tempMunis, muniCode]);
      if (!tempDepts.includes(deptCode)) {
        setTempDepts([...tempDepts, deptCode]);
      }
    }
  };

  const selectAllColombia = () => {
    const allDepts = COLOMBIA_DIVIPOLA.map((d) => d.code);
    const allMunis = COLOMBIA_DIVIPOLA.flatMap((d) => d.municipalities.map((m) => m.code));
    setTempDepts(allDepts);
    setTempMunis(allMunis);
  };

  const clearAll = () => {
    setTempDepts([]);
    setTempMunis([]);
  };

  const filteredDepts = COLOMBIA_DIVIPOLA.filter((d) => {
    const matchesDept = d.name.toLowerCase().includes(search.toLowerCase());
    const matchesMuni = d.municipalities.some((m) => m.name.toLowerCase().includes(search.toLowerCase()));
    return matchesDept || matchesMuni;
  });

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Cobertura de Entrega (DIVIPOLA Colombia)"
      maxWidth="lg"
    >
      <div className="space-y-4 pt-2">
        <p className="text-xs text-[var(--color-text-muted)]">
          Selecciona los departamentos y municipios donde tu método de entrega está disponible.
        </p>

        {/* Search bar & quick select */}
        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar departamento o municipio..."
              className="pl-9 text-xs"
              aria-label="Buscar en catálogo DIVIPOLA"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                aria-label="Borrar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={selectAllColombia}
              className="text-xs font-bold text-[var(--color-primary)] hover:underline px-2 py-1"
            >
              Toda Colombia
            </button>
            <span className="text-gray-300">•</span>
            <button
              type="button"
              onClick={clearAll}
              className="text-xs font-semibold text-gray-500 hover:underline px-2 py-1"
            >
              Limpiar
            </button>
          </div>
        </div>

        {/* Departments list with expandable municipalities */}
        <div className="max-h-80 overflow-y-auto space-y-3 pr-1 border border-[var(--color-border)] rounded-xl p-3 bg-[var(--color-surface-subtle)]">
          {filteredDepts.length === 0 ? (
            <p className="text-xs text-center text-gray-500 py-6">No se encontraron departamentos ni municipios.</p>
          ) : (
            filteredDepts.map((dept) => {
              const isDeptSelected = tempDepts.includes(dept.code);
              const deptMunis = dept.municipalities;
              const selectedCount = deptMunis.filter((m) => tempMunis.includes(m.code)).length;

              return (
                <div
                  key={dept.code}
                  className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-3 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isDeptSelected}
                        onChange={() => toggleDepartment(dept.code)}
                        className="rounded border-[var(--color-border)] text-[var(--color-primary)] focus:ring-[var(--color-primary)]"
                      />
                      <span className="font-bold text-xs text-[var(--color-text)] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                        {dept.name}
                        <span className="text-[10px] text-gray-400 font-mono">({dept.code})</span>
                      </span>
                    </label>

                    <span className="text-[11px] text-[var(--color-text-muted)] font-medium">
                      {selectedCount} de {deptMunis.length} municipios
                    </span>
                  </div>

                  {/* Municipalities chips */}
                  <div className="flex flex-wrap gap-1.5 pt-1 pl-6">
                    {deptMunis.map((muni) => {
                      const isMuniSelected = tempMunis.includes(muni.code);

                      return (
                        <button
                          key={muni.code}
                          type="button"
                          onClick={() => toggleMunicipality(muni.code, dept.code)}
                          className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors flex items-center gap-1 ${
                            isMuniSelected
                              ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] font-bold'
                              : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200'
                          }`}
                          aria-pressed={isMuniSelected}
                        >
                          {isMuniSelected && <Check className="w-3 h-3" />}
                          <span>{muni.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected summary & actions */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[var(--color-border)]">
          <span className="text-xs text-[var(--color-text-muted)]">
            Total seleccionado: <strong className="text-[var(--color-text)]">{tempDepts.length}</strong> departamentos,{' '}
            <strong className="text-[var(--color-text)]">{tempMunis.length}</strong> municipios.
          </span>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                onConfirm(tempDepts, tempMunis);
                onClose();
              }}
            >
              Aplicar Cobertura
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
};
