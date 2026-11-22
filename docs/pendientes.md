# Pendientes de front (solo lo estratégico)

Depurado el 2026-11-22 (R13) contra el código y `api/openapi.yaml`. Solo entra lo que falta y mueve producto, ingresos, cumplimiento o seguridad. Lo resuelto y los pulidos menores se retiraron: viven en git y en `docs/sesiones/`. No registra decisiones: esas están en `docs/decisiones.md` y `docs/backend/decisiones.md`. Cuando un pendiente se cierre, se borra de aquí.

## A. Construcción de front

| Tema | Falta | Por qué es estratégico |
|---|---|---|
| Analítica de compra | Evento `purchase` en la confirmación del checkout | Sin él no se mide la conversión |
| Multi-tienda | `GET /stores` y selector de tienda; hoy el panel usa `tenantId` como `store_id` | Habilita negocios con más de una tienda |
| Datos | Migrar importar y exportar productos al motor de trabajos | Importaciones grandes sin bloquear la pantalla |
| Integraciones de facturación y envío | Alegra y Siigo (reenvío de factura rechazada, estado DIAN) y campos de cada transportadora | Cumplimiento y operación de pedidos |

## B. Verificación que sigue obligatoria

- Recorrido real a 360, 640, 768, 1024, 1280 y 1536 px (regla 2026-10-31) de lo que solo tiene prueba automática o ninguna: cupones (Promociones del panel y cupón del checkout), panel y editor de imagen, integraciones, conversaciones, editor de apariencia y tipografías de la tienda. Detalle de las especificaciones: `e2e/responsive-panel.spec.ts`, `e2e/storefront-responsive.spec.ts`, `e2e/storefront-pages-responsive.spec.ts`.
- Confirmar con backend que acepta las páginas de plantilla de la tienda (categoría, búsqueda, carrito y 404), que el contrato ya declara.

## C. Lo aporta la gente

- Textos legales: Términos con la prueba vigente (3 días), fecha de última actualización, datos del vendedor, autorización de importación y texto de IVA.
- Cifras de métricas y ROI de la landing.
- Dominios reales de `paymentConfig.ts`.
- Riesgo legal de no poder exportar datos tras vencer la prueba.

## D. Backend

- Aprobar los contratos de apariencia (`assistant.chatStyle`, `assistantAvatarUrl`) y de reservas 0.3.0.
- `POST /bot-config/simulate` y la bandera `bot.simulator.ai`; recomendación del bot solo del catálogo real.
- Margen real con costos medidos.
- Implementar en `apps/api` los cupones (contrato 0.5.1) y el dinero con hasta dos decimales: hoy el servidor guarda enteros.
