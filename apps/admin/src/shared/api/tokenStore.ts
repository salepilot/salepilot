/**
 * Access token del Control Plane: SOLO en memoria. Nunca en localStorage, sessionStorage, cookies legibles ni la URL.
 * El refresh vive en una cookie HttpOnly que el front no lee.
 */
let accessToken: string | null = null;

export const getAccessToken = (): string | null => accessToken;
export const setAccessToken = (token: string | null): void => {
  accessToken = token;
};
