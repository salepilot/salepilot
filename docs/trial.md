# Documentación de Prueba Gratuita y Plan Gratuito (Sesión 12B)

## 1. Máquina de Estados de Suscripción (`SubscriptionStatus`)
- `trialing`: Periodo de prueba de 7 días activo con todas las funciones Pro habilitadas.
- `active`: Suscripción de pago activa (Pro o Negocios).
- `past_due`: Pago pendiente o tarjeta rechazada; muestra la alerta para actualizar el método de pago.
- `canceled`: Suscripción cancelada que conserva acceso hasta el final del periodo facturado.
- `trial_expired`: Prueba finalizada sin elegir plan; bloquea funciones avanzadas y muestra opciones para elegir plan, continuar gratis o exportar datos.
- `free`: Plan gratuito permanente con límites básicos (1ñ25 mensajes/mes, 1 webchat, 1 usuario).

## 2. Mapa de Entitlements
| Clave | Tipo | Prueba | Gratuito | Pro | Business |
|---|---|---|---|---|---|
| `messages_month` | límite | 2,500 | 100 | 2,500 | 10,000 |
| `channels` | límite | 4 | 1 | 4 | 10 |
| `seats` | límite | 5 | 1 | 5 | 15 |
| `connectors` | límite | 3 | 0 | 3 | 10 |
| `ai_tokens` | límite | 250,000 | 10,000 | 250,000 | 1,000,000 |
| `channels.instagram` | función | true | false | true | true |
| `bot.simulator` | función | true | false | true | true |
| `analytics.export` | función | true | true | true | true |
| `store.assistant` | función | true | false | true | true |

## 3. Textos y Restricciones de UX
- **Sin tarjeta**: Promesa honesta "7 días de prueba gratis. Sin tarjeta de crédito."
- **Casilla de términos**: NO premarcada por defecto (cumplimiento normativo y WCAG).
- **Captcha**: No interactivo (sin acertijos, WCAG 2.2 · 3.3.8) con soporte para Cloudflare Turnstile / reCAPTCHA v3.
- **Límites de consumo**: Componente unificado `LimitMeter` con aviso preventivo al 80% y estado informado al 100% (garantizando que no se pierden mensajes entrantes de clientes).
- **Pasarela de pagos**: Checkout alojado (`hosted_redirect`) con lista blanca de dominios seguros (previene open redirect y elimina campos de tarjeta en el front).

## 4. Embudo de Eventos de Analítica
- `signup_started` -> `signup_completed` -> `email_verified` -> `onboarding_step_completed` -> `activation_reached`
- `trial_banner_viewed`, `upgrade_cta_clicked`, `checkout_started`, `plan_changed`, `trial_expired_viewed`, `extension_requested`, `trial_cancelled`
*Nota: Sanitización automática estricta que excluye correo, teléfonos, nombres y contenido de mensajes por diseño.*

## 5. Pasos para Conectar el Backend Real
1. Configurar la URL base de API en las variables de entorno de producción (`VITE_API_BASE_URL`).
2. Configurar las credenciales de la pasarela de pagos alojada (Wompi / Stripe / Mercado Pago) en el backend.
3. Asegurar las cabeceras CORS y cookies `HttpOnly` para el intercambio de tokens de sesión y refresh tokens.
