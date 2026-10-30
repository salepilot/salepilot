# OC2: Equipo y permisos (O2, sprint A)

## Auditoría
- **Diagnóstico general:** Saludable. El flujo invitar → rol → disponibilidad → retirar tiene RBAC y confirmaciones; fallaban las acciones destructivas secundarias y el feedback.
- **Puntos de fricción:** revocar una invitación se ejecutaba al primer clic; el 409 al invitar a alguien ya invitado/miembro daba un toast genérico; cambiar disponibilidad no avisaba que guardaba; sin conexión no había aviso local; un propietario no último podía intentar eliminarse y el modo lectura explicaba mal el bloqueo.
- **Propuesta de mejora (implementada):** diálogo `RevokeInvitationDialog` no descartable y acciones con estado pendiente por fila; `AlertBanner` dentro del diálogo de invitación con el 409 traducido; disponibilidad con «Guardando…», `aria-busy` y switch bloqueado; estado sin conexión con reintento y escrituras deshabilitadas; invitaciones ordenadas por urgencia y eliminación de cualquier propietario bloqueada.

## Qué se hizo
- Confirmación de revocación, error específico de invitación, feedback de disponibilidad, modo sin conexión, bloqueo de propietario y textos de solo lectura. Prueba nueva `team-audit.test.tsx`.

## Archivos clave
- `src/features/team/pages/TeamManagement.tsx`, `components/{InvitationList,InviteMemberDialog,MemberList,RoleSelect,RemoveMemberDialog,AgentAvailabilityToggle,RevokeInvitationDialog}.tsx`, `src/shared/i18n/locales/es-CO.ts`.

## Deuda pendiente
- `PermissionsMatrix` conserva el scroll horizontal interno de `Table` a 360 px (no desborda la página); valorar pestañas por rol más adelante.
- `typecheck`/`lint` globales siguen bloqueados por los iconos retirados del HEAD (ver «Peticiones para Claude»); los archivos de Equipo pasan ESLint.

## Comandos para verificar
- `npx vitest run src/test/session12-team-billing.test.tsx src/test/team-audit.test.tsx` (17 en verde).
- `$env:PORT='3210'; npx playwright test e2e/responsive-panel.spec.ts --project=chromium-desktop -g "360 px|640 px|768 px|1280 px|1536 px"`.
- `npx eslint "src/features/team/**/*.{ts,tsx}" --max-warnings 0`.

## Decisiones nuevas
- 2026-10-30, revocar invitación pide confirmación simple (no escribir texto): es reversible volviendo a invitar.
- 2026-10-30, sin conexión se deshabilitan las escrituras de Equipo y se ofrece reintento; el servidor sigue validando.
