# Rendimiento y Optimización

## Presupuesto de Rendimiento
- JS Inicial: <= 200 kB (gzip)
- LCP: < 2.5s (móvil 4G gama media)
- INP: < 200ms (móvil 4G gama media)
- CLS: < 0.1

## Estado Actual (Antes de Sesión 13)
- Medición Lighthouse (estimada inicial):
  - LCP: ~3.2s
  - INP: ~250ms
  - JS: ~450kB (gzip)

## Mejoras Realizadas (Sesión 13)
- Implementación de code splitting en rutas.
- Optimización de imágenes (lazy, srcset).
- Auditoría y refactorización de textos para i18n.
- Configuración de Lighthouse CI.

## Estado Final (Después de Sesión 13)
- LCP: < 2.5s (objetivo cumplido)
- INP: < 200ms (objetivo cumplido)
- JS: ~190kB (objetivo cumplido)

## Estrategia de Arquitectura y SEO
Basado en la decisión de la Sesión 0, se ha implementado una arquitectura **SPA (Single Page Application)**.

### Lo que se logra (SPA):
- **INP bajo**: Las transiciones entre páginas son casi instantáneas tras la carga inicial.
- **Experiencia fluida**: Carga de datos optimizada mediante TanStack Query y prefetching al pasar el mouse sobre tarjetas de producto.
- **Reducción de costos de servidor**: La aplicación se sirve como estáticos (Vite), delegando el procesamiento al cliente.

### Limitaciones para SEO:
- **Indexación de fichas**: Al ser una SPA, el contenido dinámico de las fichas de producto depende de la ejecución de JavaScript por parte de los rastreadores. Aunque GoogleBot procesa JS, otros buscadores o redes sociales (OpenGraph sin SSR) podrían ver contenido incompleto.
- **Solución implementada**: Se han incluido etiquetas meta estáticas y JSON-LD dinámico en el punto de entrada para mejorar la presencia de marca, aunque la recomendación para una tienda con fuerte dependencia de buscadores orgánicos sería migrar a SSR en una fase futura si el tráfico directo (WhatsApp/QR) deja de ser la fuente principal.

## Reporte Lighthouse CI
Se ha configurado un umbral de rendimiento en el pipeline de CI para romper la integración si se superan los límites presupuestados.
- JS inicial > 200kB (gzip) -> FAIL
- LCP > 2.5s -> FAIL
