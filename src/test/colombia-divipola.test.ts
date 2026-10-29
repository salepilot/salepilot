import { describe, expect, it } from 'vitest';
import { COLOMBIA_DEPARTMENTS, COLOMBIA_MUNICIPALITIES } from '@/features/storefront/hooks/colombia.constants';
import { isColombiaDepartment, isMunicipalityOf, municipalitiesOf } from '@/features/storefront/hooks/colombia';

describe('Departamentos y municipios de Colombia (DIVIPOLA)', () => {
  it('trae los 33 departamentos (con el Distrito Capital) y 1.122 entradas', () => {
    expect(COLOMBIA_DEPARTMENTS).toHaveLength(33);
    const total = COLOMBIA_DEPARTMENTS.reduce((count, department) => count + COLOMBIA_MUNICIPALITIES[department].length, 0);
    expect(total).toBe(1122);
  });

  it('cada departamento tiene municipios y ninguno repite nombre ni viene vacío o en mayúsculas', () => {
    for (const department of COLOMBIA_DEPARTMENTS) {
      const list = COLOMBIA_MUNICIPALITIES[department];
      expect(list.length, department).toBeGreaterThan(0);
      expect(new Set(list).size, department).toBe(list.length);
      for (const name of list) {
        expect(name.trim(), department).toBe(name);
        expect(name.length, department).toBeGreaterThan(1);
        expect(name === name.toUpperCase() && name.length > 4, name).toBe(false);
      }
    }
  });

  it('las ciudades principales están en su departamento', () => {
    expect(isMunicipalityOf('Antioquia', 'Medellín')).toBe(true);
    expect(isMunicipalityOf('Valle del Cauca', 'Santiago de Cali')).toBe(true);
    expect(isMunicipalityOf('Bogotá D.C.', 'Bogotá D.C.')).toBe(true);
    expect(isMunicipalityOf('Atlántico', 'Barranquilla')).toBe(true);
    expect(isMunicipalityOf('Antioquia', 'Santiago de Cali')).toBe(false);
    expect(isMunicipalityOf('Cundinamarca', 'Bogotá D.C.')).toBe(false);
  });

  it('un departamento inexistente no tiene municipios', () => {
    expect(isColombiaDepartment('Atlantis')).toBe(false);
    expect(municipalitiesOf('Atlantis')).toEqual([]);
    expect(isMunicipalityOf('Atlantis', 'Medellín')).toBe(false);
  });

  it('conserva tildes, eñes y partículas en minúscula', () => {
    expect(municipalitiesOf('Nariño')).toContain('San Andrés de Tumaco');
    expect(municipalitiesOf('Norte de Santander')).toContain('San José de Cúcuta');
    expect(municipalitiesOf('Antioquia')).toContain('Santa Fé de Antioquia');
  });
});
