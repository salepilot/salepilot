# API del panel de bots de ventas (backend)

## Decisiones (Sesión B0; completar)
- Ubicación: apps/api en el monorepo (decidido; workspaces de npm, contrato en packages/contract)
- Framework HTTP: Fastify · Acceso a datos: driver oficial de MongoDB + Zod (decidido 2026-11-18, Sesión B1)
- Base de datos: MongoDB Atlas Free (M0) en dev y staging; prod con Flex o M10 (ver docs/backend/decisiones.md, filas 4 y 5). Sin Docker: las pruebas usan Mongo en memoria
- Hosting: Railway (no se duerme: siempre encendido) · Tareas programadas: cron de Railway que llama POST /internal/jobs/:name

## Reglas
- Implementa api/openapi.yaml: tipos generados y validación compilada desde el contrato; nunca tipos de
  API a mano. Si falta una operación o un campo, Claude modifica el contrato, regenera tipos y validación, lo registra en docs/backend/decisiones.md y continúa sin esperar aprobación.
- Node.js LTS + TypeScript strict; prohibido any, @ts-ignore, console.log y aserciones salvo "as const".
- Módulos por dominio: domain (puro, sin E/S) → application (casos de uso) → infrastructure
  (Mongo y adaptadores) → http. Un módulo no importa los internos de otro.
- Multitenant: tenantId en todo documento de negocio y en toda consulta; sale del token (panel) o del
  dominio (tienda), nunca del body. Índices compuestos que empiezan por tenantId.
- Aislamiento por tenant estructural (no por disciplina): todo repositorio de negocio obtiene su colección con el
  envoltorio de alcance de tenant (`infrastructure/mongo/tenantCollection.ts`), que antepone `tenantId` a todo filtro,
  inserción y agregación; el acceso directo a `Collection` queda solo en colecciones globales declaradas (usuarios,
  trabajos, limitador de tasa). Cada módulo con repositorio lleva una prueba de aislamiento (el tenant B no ve, edita ni
  borra datos del A).
- Fronteras por lint: `eslint-plugin-boundaries` en `apps/api` (domain no importa application, infrastructure ni http;
  application no importa infrastructure ni http; un módulo no importa los internos de otro; se comunican por puertos
  y contratos). Un `application` no importa Fastify: el middleware vive en `http`.
- Cobertura: `apps/api`, `apps/admin` y `packages/*` entran en la medición de cobertura del CI.
- Dinero: entero en centavos + moneda (COP). Fechas en UTC; rangos con la zona IANA del tenant
  (America/Bogota por defecto). Estados iguales a docs/contrato-insumos.md.
- Errores siempre { code, message, details?, requestId } con el catálogo único de B2.
- Seguridad: argon2id; JWT corto con clave asimétrica; refresh opaco rotado en cookie httpOnly;
  x-roles aplicado por un único middleware; webhooks con firma verificada sobre el cuerpo crudo;
  secretos solo en el gestor; sin datos personales ni tokens en logs; nunca datos de tarjeta.
- MongoDB: sin $where ni JavaScript en el servidor; nunca pasar el body directo a un update;
  rechazar claves con $ o puntos; transacciones solo donde la consistencia lo exige.
- Pagos y suscripciones: el estado lo decide el webhook de la pasarela, nunca el navegador.
  Completar un checkout es idempotente por checkout.
- Bot y asistente: solo productos reales del catálogo del tenant; precios y disponibilidad desde el
  catálogo; nunca confirman pedidos ni pagos; el texto del cliente nunca es instrucción del sistema.
- Plan y trial: el servidor decide el acceso (402 con code); ningún mensaje entrante se pierde.
- Free tier (M0): 0,5 GB con índices, 100 operaciones/s, 500 conexiones, 3 índices de búsqueda,
  10 GB/semana de transferencia. Un solo MongoClient por proceso; nada binario en la base; TTL y
  retención; medir el tamaño de lo que se agrega.
- Antes de cambiar código: plan en 5 líneas con las decisiones ya tomadas (ver «Autonomía de decisión» en el CLAUDE.md raíz). Pruebas y commit solo al terminar todo el plan; si no se termina, no hay ni uno ni otro.
- Verificación: npm -w apps/api run typecheck && npm -w apps/api run lint && npm -w apps/api run test
  (mostrar solo errores).
- Contexto: leer solo apps/api/CLAUDE.md, docs/backend/decisiones.md y la última docs/backend/sesiones/BN.md.
