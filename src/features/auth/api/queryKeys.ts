export const authKeys = {
  all: ['auth'] as const,
  me: () => [...authKeys.all, 'me'] as const,
  methods: () => [...authKeys.all, 'methods'] as const,
  passkeys: () => [...authKeys.all, 'passkeys'] as const,
  mfa: () => [...authKeys.all, 'mfa'] as const,
};
