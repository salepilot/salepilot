import { useState } from 'react';
import { queryClient } from '@/shared/api';
import { db } from '../db';
import { BROWSER_LATENCY_MS, resetDevState, updateDevState } from '../devState';
import { clearStoredScenarios } from './persistence';
import { Badge, PanelButton, Section, Stat } from './controls';

const countsOf = () => ({
  productos: db.products.length,
  pedidos: db.orders.length,
  contactos: db.contacts.length,
  conversaciones: db.conversations.length,
  equipo: db.team.length,
  canales: db.channels.length,
});

export const DataTab = () => {
  const [, setRevision] = useState(0);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const counts = countsOf();

  const resetMockData = () => {
    db.reset();
    void queryClient.resetQueries();
    setRevision((value) => value + 1);
    setConfirmingReset(false);
    setFeedback('Datos del mock restablecidos. Las pantallas abiertas vuelven a pedir sus datos.');
  };

  const resetScenarios = () => {
    resetDevState();
    clearStoredScenarios();
    // Igual que el arranque del navegador: la tienda en borrador no se fuerza visible.
    updateDevState({ latencyMs: BROWSER_LATENCY_MS, storeVisibleOverride: false });
    setFeedback('Escenarios, plan y banderas del panel volvieron a sus valores iniciales.');
  };

  const reloadQueries = () => {
    void queryClient.resetQueries();
    setRevision((value) => value + 1);
    setFeedback('Se volvieron a pedir los datos de las consultas activas.');
  };

  const clearCache = () => {
    queryClient.clear();
    setFeedback('Caché de consultas vaciada. Se llenará de nuevo al navegar.');
  };

  return (
    <div className="space-y-4">
      <Section
        title="Datos simulados"
        description="La base vive en memoria: restablecerla no toca el almacenamiento del navegador."
        action={<Badge tone="primary">en memoria</Badge>}
      >
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Productos" value={counts.productos} />
          <Stat label="Pedidos" value={counts.pedidos} />
          <Stat label="Contactos" value={counts.contactos} />
          <Stat label="Chats" value={counts.conversaciones} />
          <Stat label="Equipo" value={counts.equipo} />
          <Stat label="Canales" value={counts.canales} />
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] px-2.5 py-2 text-xs">
          <span className="font-semibold text-[var(--color-text-muted)]">Tienda mock</span>
          <Badge tone={db.storeSettings.status === 'published' ? 'success' : 'warning'}>{db.storeSettings.status}</Badge>
          <span className="break-all text-[var(--color-text-subtle)]">/{db.storeSettings.slug}</span>
        </div>
      </Section>

      <Section title="Consultas" description="Útil después de cambiar datos o escenarios a mano.">
        <div className="flex flex-wrap gap-2">
          <PanelButton onClick={reloadQueries}>Volver a pedir los datos</PanelButton>
          <PanelButton onClick={clearCache}>Vaciar caché</PanelButton>
        </div>
      </Section>

      <Section title="Restablecer" description="Las acciones destructivas piden una segunda confirmación.">
        <div className="space-y-2">
          <PanelButton
            onClick={() => {
              if (!confirmingReset) {
                setConfirmingReset(true);
                setFeedback('Pulsa otra vez para confirmar el restablecimiento de los datos.');
                return;
              }
              resetMockData();
            }}
            variant={confirmingReset ? 'danger' : 'secondary'}
            className="w-full"
          >
            {confirmingReset ? 'Confirmar: restablecer datos' : 'Restablecer datos del mock'}
          </PanelButton>
          <PanelButton onClick={resetScenarios} className="w-full">
            Restablecer escenarios del panel
          </PanelButton>
        </div>
      </Section>

      {feedback ? (
        <p role="status" className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs text-[var(--color-text-muted)]">
          {feedback}
        </p>
      ) : null}
    </div>
  );
};
