/**
 * Copiar y descargar en el propio navegador, sin servidor ni almacenamiento: los secretos del alta y los códigos de
 * recuperación nunca pasan por `localStorage`, la URL ni los registros. Ambas devuelven si funcionó para avisar.
 */
export const copyText = async (text: string): Promise<boolean> => {
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

/** Descarga un texto como archivo con un Blob local; la URL temporal se revoca en cuanto se usa. */
export const downloadText = (fileName: string, text: string, type: string): boolean => {
  try {
    if (typeof URL.createObjectURL !== 'function') return false;
    const url = URL.createObjectURL(new Blob([text], { type }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
};

const GROUP_SEPARATOR = ' ';

/** Agrupa un texto en bloques (el secreto base32 de 4 en 4) para leerlo sin perderse. */
export const groupEvery = (text: string, size: number): string => {
  const groups: string[] = [];
  for (let index = 0; index < text.length; index += size) groups.push(text.slice(index, index + size));
  return groups.join(GROUP_SEPARATOR);
};
