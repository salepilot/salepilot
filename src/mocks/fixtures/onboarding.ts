export const onboardingProgressFixture = {
  steps: [
    {
      id: 'connect_channel',
      label: 'Conectar canal',
      completed: true,
      completedAt: '2026-10-20T10:00:00Z',
    },
    {
      id: 'sync_catalog',
      label: 'Sincronizar catálogo',
      completed: true,
      completedAt: '2026-10-20T11:00:00Z',
    },
    {
      id: 'configure_bot',
      label: 'Configurar bot',
      completed: false,
      completedAt: null,
    },
    {
      id: 'test_simulator',
      label: 'Probar simulador',
      completed: false,
      completedAt: null,
    },
    {
      id: 'invite_team',
      label: 'Invitar equipo',
      completed: false,
      completedAt: null,
    },
    {
      id: 'first_conversation',
      label: 'Primera conversación',
      completed: false,
      completedAt: null,
    },
  ],
  percentage: 33,
  isCompleted: false,
};
