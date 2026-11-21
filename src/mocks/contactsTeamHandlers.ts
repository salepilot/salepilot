import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { consumeMockInvitation, getMockAuthUser, MOCK_INVITATION_MEMBER_TOKEN, MOCK_INVITATION_TOKEN } from './authHandlers';
import { db } from './db';
import { MOCK_CURRENT_USER_ID } from './fixtures/team';

type Contact = components['schemas']['Contact'];
type TeamMember = components['schemas']['TeamMember'];
type TeamInvitation = components['schemas']['TeamInvitation'];

const PAGE_SIZE_DEFAULT = 20;
const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 30;
const MAX_NOTES = 2000;
const INVITATION_TTL_DAYS = 7;
const ERASED_NAME = 'Contacto eliminado';

const error = (status: number, code: string, message: string, requestId: string, details?: Record<string, unknown>) =>
  HttpResponse.json({ code, message, requestId, ...(details ? { details } : {}) }, { status });
const notFound = (what: string) => error(404, 'not_found', `${what} no encontrado`, 'req_404');

export const contactsTeamHandlers = [
  // ---- Contactos
  http.get('/api/v1/contacts', ({ request }) => {
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const offset = Number(url.searchParams.get('cursor')?.replace('cur_contacts_', '') ?? '0') || 0;
    const limit = Number(url.searchParams.get('limit')) || PAGE_SIZE_DEFAULT;

    const matches = q
      ? db.contacts.filter((c) => [c.fullName, c.phone, c.email ?? ''].some((value) => value.toLowerCase().includes(q)))
      : db.contacts;
    return HttpResponse.json({
      items: matches.slice(offset, offset + limit),
      nextCursor: offset + limit < matches.length ? `cur_contacts_${offset + limit}` : null,
    });
  }),

  http.get('/api/v1/contacts/:id', ({ params }) => {
    const contact = db.contacts.find((c) => c.id === params.id);
    return contact ? HttpResponse.json(contact) : notFound('Contacto');
  }),

  http.post('/api/v1/contacts', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as Partial<Contact> | null;
    const fullName = body?.fullName?.trim() ?? '';
    const phone = body?.phone?.trim() ?? '';
    if (fullName.length < 2 || !/^\+?\d{7,15}$/.test(phone)) {
      return error(422, 'validation_error', 'Revisa el nombre y el teléfono', 'req_422', { fields: ['fullName', 'phone'] });
    }
    if (db.contacts.some((c) => c.phone === phone)) {
      return error(409, 'contact_exists', 'Ya existe un contacto con ese teléfono', 'req_409');
    }
    const created: Contact = {
      id: `con_${Date.now()}`,
      fullName,
      phone,
      email: body?.email ?? null,
      channel: body?.channel ?? 'whatsapp',
      tags: [],
      notes: null,
      totalOrdersCount: 0,
      totalSpentCop: 0,
      createdAt: new Date().toISOString(),
    };
    db.contacts = [created, ...db.contacts];
    return HttpResponse.json(created, { status: 201 });
  }),

  http.patch('/api/v1/contacts/:id', async ({ params, request }) => {
    const contact = db.contacts.find((c) => c.id === params.id);
    if (!contact) return notFound('Contacto');
    const body = (await request.json().catch(() => null)) as { tags?: string[]; notes?: string | null } | null;
    if (!body) return error(422, 'validation_error', 'Cuerpo inválido', 'req_422');
    if (body.tags && (body.tags.length > MAX_TAGS || body.tags.some((tag) => tag.trim() === '' || tag.length > MAX_TAG_LENGTH))) {
      return error(422, 'validation_error', 'Etiquetas inválidas', 'req_422', { fields: ['tags'] });
    }
    if (typeof body.notes === 'string' && body.notes.length > MAX_NOTES) {
      return error(422, 'validation_error', 'Las notas superan el máximo', 'req_422', { fields: ['notes'] });
    }
    const updated: Contact = {
      ...contact,
      ...(body.tags ? { tags: body.tags } : {}),
      ...('notes' in body ? { notes: body.notes ?? null } : {}),
    };
    db.contacts = db.contacts.map((c) => (c.id === updated.id ? updated : c));
    return HttpResponse.json(updated);
  }),

  http.post('/api/v1/contacts/:id/erasure', ({ params }) => {
    const contact = db.contacts.find((c) => c.id === params.id);
    if (!contact) return notFound('Contacto');
    const erased: Contact = { ...contact, fullName: ERASED_NAME, phone: '', email: null, tags: [], notes: null };
    db.contacts = db.contacts.map((c) => (c.id === erased.id ? erased : c));
    return new HttpResponse(null, { status: 204 });
  }),

  // ---- Equipo
  http.get('/api/v1/team/members', () => HttpResponse.json({ items: db.team, nextCursor: null })),

  http.patch('/api/v1/team/members/:id', async ({ params, request }) => {
    const member = db.team.find((m) => m.id === params.id);
    if (!member) return notFound('Integrante');
    const body = (await request.json().catch(() => null)) as Partial<Pick<TeamMember, 'role' | 'status' | 'availability'>> | null;
    if (!body) return error(422, 'validation_error', 'Cuerpo inválido', 'req_422');
    if (member.role === 'owner' && (body.role || body.status === 'disabled')) {
      return error(409, 'owner_protected', 'No se puede cambiar el rol ni desactivar a un propietario', 'req_409');
    }
    if (member.id === MOCK_CURRENT_USER_ID && body.role) {
      return error(409, 'cannot_change_own_role', 'Nadie cambia su propio rol', 'req_409b');
    }
    const updated: TeamMember = { ...member, ...body };
    db.team = db.team.map((m) => (m.id === updated.id ? updated : m));
    return HttpResponse.json(updated);
  }),

  http.delete('/api/v1/team/members/:id', ({ params }) => {
    const member = db.team.find((m) => m.id === params.id);
    if (!member) return notFound('Integrante');
    if (member.role === 'owner') return error(409, 'last_owner', 'No se puede eliminar al propietario', 'req_409');
    if (member.id === MOCK_CURRENT_USER_ID) return error(409, 'cannot_remove_self', 'No puedes eliminarte a ti mismo', 'req_409b');
    db.team = db.team.filter((m) => m.id !== member.id);
    return HttpResponse.json({ message: 'Miembro eliminado del equipo.' });
  }),

  http.get('/api/v1/team/invitations', () => HttpResponse.json({ items: db.teamInvitations, nextCursor: null })),

  http.post('/api/v1/team/invitations', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { email?: string; role?: TeamInvitation['role'] } | null;
    const email = body?.email?.trim().toLowerCase() ?? '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !body?.role) {
      return error(422, 'validation_error', 'Correo o rol inválido', 'req_422');
    }
    if (db.teamInvitations.some((inv) => inv.email === email && inv.status === 'pending') || db.team.some((m) => m.email === email)) {
      return error(409, 'already_invited', 'Esa persona ya tiene una invitación o ya es parte del equipo', 'req_409');
    }
    const now = new Date();
    const invitation: TeamInvitation = {
      id: `inv_${Date.now()}`,
      email,
      role: body.role,
      status: 'pending',
      invitedByName: db.team.find((m) => m.id === MOCK_CURRENT_USER_ID)?.fullName ?? '',
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + INVITATION_TTL_DAYS * 86400000).toISOString(),
    };
    db.teamInvitations = [invitation, ...db.teamInvitations];
    return HttpResponse.json({ invitationId: invitation.id, email, role: invitation.role, createdAt: invitation.createdAt }, { status: 201 });
  }),

  // POST /team/invitations/accept: quien ya tiene cuenta acepta con su sesión. Todo caso inválido es el mismo 404.
  http.post('/api/v1/team/invitations/accept', async ({ request }) => {
    if (!getMockAuthUser()) return error(401, 'unauthenticated', 'No hay una sesión activa.', 'req_401');
    const body = (await request.json().catch(() => null)) as { invitationToken?: unknown } | null;
    const token = body?.invitationToken;
    if (typeof token !== 'string' || token.length === 0 || token.length > 200) {
      return error(422, 'validation_failed', 'Verifica los campos ingresados en el formulario.', 'req_422', {
        field: 'invitationToken',
        error: 'Este campo es obligatorio.',
      });
    }
    if (token === MOCK_INVITATION_MEMBER_TOKEN) {
      return error(409, 'already_member', 'Esa persona ya es integrante del equipo.', 'req_409_member');
    }
    const joined = token === MOCK_INVITATION_TOKEN ? consumeMockInvitation() : null;
    return joined ? HttpResponse.json(joined) : notFound('Invitación');
  }),

  http.post('/api/v1/team/invitations/:id/resend', ({ params }) => {
    const invitation = db.teamInvitations.find((inv) => inv.id === params.id);
    if (!invitation) return notFound('Invitación');
    if (invitation.status === 'accepted' || invitation.status === 'revoked') {
      return error(409, 'invitation_closed', 'La invitación ya no está activa', 'req_409');
    }
    const renewed: TeamInvitation = {
      ...invitation,
      status: 'pending',
      expiresAt: new Date(Date.now() + INVITATION_TTL_DAYS * 86400000).toISOString(),
    };
    db.teamInvitations = db.teamInvitations.map((inv) => (inv.id === renewed.id ? renewed : inv));
    return HttpResponse.json(renewed);
  }),

  http.delete('/api/v1/team/invitations/:id', ({ params }) => {
    const invitation = db.teamInvitations.find((inv) => inv.id === params.id);
    if (!invitation) return notFound('Invitación');
    db.teamInvitations = db.teamInvitations.filter((inv) => inv.id !== invitation.id);
    return new HttpResponse(null, { status: 204 });
  }),
];
