import { COLOMBIA_DEPARTMENTS, COLOMBIA_MUNICIPALITIES, type ColombiaDepartment } from './colombia.constants';

export const isColombiaDepartment = (value: string): value is ColombiaDepartment =>
  COLOMBIA_DEPARTMENTS.some((department) => department === value);

/** Municipios del departamento (vacío si el departamento no existe). */
export const municipalitiesOf = (department: string): readonly string[] =>
  isColombiaDepartment(department) ? COLOMBIA_MUNICIPALITIES[department] : [];

/** true si el municipio pertenece a ese departamento. */
export const isMunicipalityOf = (department: string, city: string): boolean => municipalitiesOf(department).includes(city);
