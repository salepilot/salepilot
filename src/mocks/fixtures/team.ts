// @ts-nocheck
import type { TeamMember } from '@/shared/api';

export const mockTeamMembers: TeamMember[] = [
  {
    id: 'user-1',
    name: 'Carlos Mendoza',
    email: 'carlos.mendoza@modasmedellin.co',
    role: 'owner',
    status: 'active',
    joinedAt: '2026-01-15T08:30:00Z',
    lastActiveAt: '2026-10-23T09:10:00Z',
    avatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=120&auto=format&fit=crop&q=80',
  },
  {
    id: 'user-2',
    name: 'Laura Restrepo',
    email: 'laura.restrepo@modasmedellin.co',
    role: 'admin',
    status: 'active',
    joinedAt: '2026-02-01T10:00:00Z',
    lastActiveAt: '2026-10-23T08:45:00Z',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120&auto=format&fit=crop&q=80',
  },
  {
    id: 'user-3',
    name: 'Mateo Giraldo',
    email: 'mateo.giraldo@modasmedellin.co',
    role: 'agent',
    status: 'active',
    joinedAt: '2026-03-10T14:20:00Z',
    lastActiveAt: '2026-10-23T09:12:00Z',
    avatarUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=120&auto=format&fit=crop&q=80',
  },
  {
    id: 'user-4',
    name: 'Sofía Morales',
    email: 'sofia.morales@modasmedellin.co',
    role: 'agent',
    status: 'active',
    joinedAt: '2026-04-18T11:15:00Z',
    lastActiveAt: '2026-10-23T07:50:00Z',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
  },
  {
    id: 'user-5',
    name: 'Daniel Ortiz',
    email: 'daniel.ortiz@modasmedellin.co',
    role: 'viewer',
    status: 'active',
    joinedAt: '2026-06-01T09:00:00Z',
    lastActiveAt: '2026-10-22T17:30:00Z',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80',
  },
];

export interface TeamInvitation {
  id: string;
  email: string;
  role: 'admin' | 'agent' | 'viewer';
  invitedBy: string;
  invitedAt: string;
  expiresAt: string;
  status: 'pending' | 'accepted' | 'expired';
}

export const mockTeamInvitations: TeamInvitation[] = [
  {
    id: 'inv-1',
    email: 'catalina.velez@modasmedellin.co',
    role: 'agent',
    invitedBy: 'Carlos Mendoza',
    invitedAt: '2026-10-20T10:00:00Z',
    expiresAt: '2026-10-27T10:00:00Z',
    status: 'pending',
  },
  {
    id: 'inv-2',
    email: 'felipe.jaramillo@modasmedellin.co',
    role: 'viewer',
    invitedBy: 'Laura Restrepo',
    invitedAt: '2026-10-21T15:30:00Z',
    expiresAt: '2026-10-28T15:30:00Z',
    status: 'pending',
  },
];
