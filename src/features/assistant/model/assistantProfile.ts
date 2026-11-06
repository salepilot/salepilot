/** Identidad visible del asesor, configurada por el negocio. Los textos son suyos; la IA no los inventa. */
export interface AssistantProfile {
  name: string | null;
  welcomeMessage: string | null;
  avatarUrl: string | null;
  avatarAlt: string;
}

export const EMPTY_ASSISTANT_PROFILE: AssistantProfile = {
  name: null,
  welcomeMessage: null,
  avatarUrl: null,
  avatarAlt: '',
};
