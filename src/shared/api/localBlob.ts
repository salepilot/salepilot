/** Puerto de lectura de un recurso local `blob:` del navegador (rechaza si ya no existe o la CSP lo bloquea). */
export const readLocalBlob = async (url: string): Promise<Blob> => {
  const response = await fetch(url);
  return response.blob();
};
