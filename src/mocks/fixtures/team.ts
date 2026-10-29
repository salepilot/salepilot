export interface TeamInvitation {
  id: string;
  email: string;
  role: 'admin' | 'agent' | 'viewer';
  invitedBy: string;
  invitedAt: string;
  expiresAt: string;
  status: 'pending' | 'accepted' | 'expired';
}

export interface TeamMemberFixture {
  id: string;
  name: string;
  fullName: string;
  email: string;
  role: 'owner' | 'admin' | 'agent' | 'viewer';
  status: 'active' | 'disabled';
  availability: 'available' | 'busy' | 'offline';
}

export const teamFixture: TeamMemberFixture[] = [
  {
    id: 'usr_12345',
    name: 'Carlos Mendoza',
    fullName: 'Carlos Mendoza',
    email: 'carlos.mendoza@ejemplo.co',
    role: 'owner',
    status: 'active',
    availability: 'available',
  },
  {
    id: 'usr_12346',
    name: 'Ana Gómez',
    fullName: 'Ana Gómez',
    email: 'ana.gomez@ejemplo.co',
    role: 'admin',
    status: 'active',
    availability: 'available',
  },
  {
    id: 'usr_12347',
    name: 'Felipe Restrepo',
    fullName: 'Felipe Restrepo',
    email: 'felipe.restrepo@ejemplo.co',
    role: 'agent',
    status: 'active',
    availability: 'busy',
  },
  {
    id: 'usr_12348',
    name: 'Sofía Vargas',
    fullName: 'Sofía Vargas',
    email: 'sofia.vargas@ejemplo.co',
    role: 'agent',
    status: 'active',
    availability: 'available',
  },
  {
    id: 'usr_12349',
    name: 'Mateo Londoño',
    fullName: 'Mateo Londoño',
    email: 'mateo.londono@ejemplo.co',
    role: 'viewer',
    status: 'disabled',
    availability: 'offline',
  },
];

export const teamInvitationsFixture: TeamInvitation[] = [
  {
    id: 'inv_1',
    email: 'invitado@ejemplo.co',
    role: 'agent',
    invitedBy: 'Carlos Mendoza',
    invitedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86400000 * 7).toISOString(),
    status: 'pending',
  },
];
