import type { components } from '@/shared/api';

/** Equipo e invitaciones tal como los define el contrato (api/openapi.yaml). */
export type TeamMemberFixture = components['schemas']['TeamMember'];
export type TeamInvitationFixture = components['schemas']['TeamInvitation'];

/** Persona con sesión en los mocks (ver POST /auth/login): no puede cambiar su propio rol ni quitarse. */
export const MOCK_CURRENT_USER_ID = 'usr_12345';

const joined = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000).toISOString();

export const teamFixture: TeamMemberFixture[] = [
  { id: MOCK_CURRENT_USER_ID, fullName: 'Carlos Mendoza', email: 'carlos.mendoza@ejemplo.co', role: 'owner', status: 'active', availability: 'available', createdAt: joined(400) },
  { id: 'usr_12346', fullName: 'Ana Gómez', email: 'ana.gomez@ejemplo.co', role: 'admin', status: 'active', availability: 'available', createdAt: joined(300) },
  { id: 'usr_12347', fullName: 'Felipe Restrepo', email: 'felipe.restrepo@ejemplo.co', role: 'agent', status: 'active', availability: 'busy', createdAt: joined(120) },
  { id: 'usr_12348', fullName: 'Sofía Vargas', email: 'sofia.vargas@ejemplo.co', role: 'agent', status: 'active', availability: 'available', createdAt: joined(60) },
  { id: 'usr_12349', fullName: 'Mateo Londoño', email: 'mateo.londono@ejemplo.co', role: 'viewer', status: 'disabled', availability: 'offline', createdAt: joined(30) },
];

export const teamInvitationsFixture: TeamInvitationFixture[] = [
  {
    id: 'inv_1',
    email: 'invitado@ejemplo.co',
    role: 'agent',
    status: 'pending',
    invitedByName: 'Carlos Mendoza',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86400000 * 7).toISOString(),
  },
  {
    id: 'inv_2',
    email: 'vencida@ejemplo.co',
    role: 'viewer',
    status: 'expired',
    invitedByName: 'Ana Gómez',
    createdAt: new Date(Date.now() - 86400000 * 20).toISOString(),
    expiresAt: new Date(Date.now() - 86400000 * 13).toISOString(),
  },
];
