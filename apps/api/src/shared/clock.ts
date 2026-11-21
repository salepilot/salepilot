/** Reloj inyectable: la hora entra por aquí para que las reglas y las pruebas no dependan de `Date.now()`. */
export interface Clock {
  now(): Date;
}
