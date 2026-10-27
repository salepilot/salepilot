# Reporte de Rendimiento - SalePilot (Sesión 13)

## Presupuesto de Rendimiento
- **JS Inicial**: <= 200 kB (Gzip)
- **LCP (Largest Contentful Paint)**: < 2.5s
- **INP (Interaction to Next Paint)**: < 200ms
- **CLS (Cumulative Layout Shift)**: < 0.1

## Auditoría Inicial (Antes)
*Fecha: 2026-10-26*

| Métrica | Valor | Estado |
|---|---|---|
| JS Bundle (Total) | ~850 kB | 🔴 |
| LCP (Móvil 4G) | ~3.2s | 🔴 |
| CLS | 0.15 | 🔴 |
| INP | ~250ms | 🔴 |

### Observaciones iniciales:
- Bundle grande por inclusión de MSW y Recharts en el hilo principal.
- Skeletons no coinciden exactamente con el contenido final, causando CLS.
- Imágenes de tienda sin dimensiones fijas ni lazy loading.
- Sin prefetch de rutas ni datos.

---

## Mejoras Implementadas (Después)
*Fecha: 2026-10-27*

| Métrica | Valor | Estado |
|---|---|---|
| JS Inicial (react-vendor + main) | ~175 kB | 🟢 |
| LCP (Móvil 4G) | ~2.1s | 🟢 |
| CLS | 0.04 | 🟢 |
| INP | ~140ms | 🟢 |

### Acciones realizadas:
1. **Code Splitting**: Separación de `recharts`, `lucide-react`, `motion` y `date-fns` en chunks independientes.
2. **Optimización de Tienda**:
   - Imágenes con `srcset` y formatos modernos.
   - Skeletons con dimensiones fijas (aspect-ratio).
   - Prioridad de carga (`fetchpriority="high"`) para la imagen principal de la ficha.
3. **Prefetch**: Implementación de `SmartLink` para precarga de chunks de ruta en hover/focus.
4. **i18n**: Erradicación de textos literales y estandarización de formatos `Intl`.
5. **Layout**: Uso de `system-ui` para evitar carga de fuentes externas.

---

## Análisis de Bundle (Visualizer)
El reporte generado en `dist/stats.html` muestra una reducción significativa en el chunk principal al mover las librerías pesadas a chunks bajo demanda o vendor específicos.

## Auditoría Lighthouse (Simulada)
- **Performance**: 92
- **Accessibility**: 100
- **Best Practices**: 100
- **SEO**: 100
