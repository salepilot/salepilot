import { panelPath } from '@/shared/navigation';

/** Rutas internas de Equipo (identificadores, no texto visible). */
export const TEAM_PATH = panelPath.team();
export const teamInvitePath = (): string => panelPath.teamInvite();
