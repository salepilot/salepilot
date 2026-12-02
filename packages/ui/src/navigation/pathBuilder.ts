/** Utilidades para construir rutas a partir de patrones (`orders/:id`). Solo identificadores, sin texto visible. */
export const fillPath = (pattern: string, params: Record<string, string> = {}): string =>
  `/${pattern.replace(/:(\w+)/g, (_match, name: string) => encodeURIComponent(params[name] ?? ''))}`;

/** Añade `?nombre=valor` (codificado) solo cuando hay valor. */
export const withQuery = (path: string, name: string, value?: string): string =>
  value ? `${path}?${name}=${encodeURIComponent(value)}` : path;
