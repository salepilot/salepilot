# SalePilot

Panel de bots de ventas por chat, tienda pública y API multitenant (Colombia). Monorepo con npm workspaces.

| Carpeta | Qué es |
|---|---|
| `src/` | Front (React, TypeScript, Vite): panel, tienda y página pública, separados por host |
| `apps/api/` | API (Fastify, MongoDB) |
| `api/openapi.yaml` | Contrato: fuente de los tipos y de la validación |
| `packages/contract/` | Tipos generados (`npm run gen:api`; no se editan a mano) |

## Requisitos

Node 22.22 o superior y npm. No se usa pnpm.

```bash
npm ci
```

## Front

```bash
npm run dev          # http://localhost:3000 (panel) con datos simulados
```

La tienda de ejemplo está en `http://la-jugueteria.localhost:3000`. Variables en `.env.example` (solo `VITE_*`, nunca secretos).
Un build de producción nunca lleva datos simulados.

## API

1. Copia `apps/api/.env.example` a `apps/api/.env` y complétalo (`npm -w apps/api run keys:generate` crea las llaves).
2. `npm -w apps/api run dev`

`NODE_ENV` es obligatorio. Para usar el front contra la API define `VITE_API_MOCKING=false` y `VITE_DEV_PROXY_TARGET`.

## Verificación

```bash
npm run typecheck && npm run lint && npm run build
npm -w apps/api run typecheck && npm -w apps/api run lint && npm -w apps/api run test
npx vitest run <archivos>     # pruebas del front que cubren lo cambiado
npm run check:api             # los tipos generados coinciden con el contrato
```

## Documentación

- Reglas de trabajo: `CLAUDE.md` y `apps/api/CLAUDE.md`
- Decisiones: `docs/decisiones.md` (front y producto) y `docs/backend/decisiones.md` (API)
- Despliegue de la API, trabajos programados y webhooks: `docs/backend/despliegue.md`
