import { Icon } from '@/shared/ui';
/* eslint-disable i18next/no-literal-string */
import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';

export const BentoGridFeatures = () => {
  const { t } = useTranslation();
  const [selectedChannel, setSelectedChannel] = useState<'wa' | 'ig' | 'ms'>('wa');

  return (
    <section id="platform" aria-labelledby="platform-title" className="scroll-mt-12 py-16 sm:py-24 bg-[var(--color-surface)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-primary)]">
            {t('marketing.platformEyebrow')}
          </p>
          <h2 id="platform-title" className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
            {t('marketing.platformTitle')}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
            {t('marketing.platformDescription')}
          </p>
        </div>

        {/* Asymmetric Bento Grid Layout */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {/* Bento Card 1: Multichannel Inbox (Span 2) */}
          <article className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs md:col-span-2 transition-all hover:border-[var(--color-primary)]/50">
            <div className="space-y-3 max-w-xl">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-xs">
                <Icon size={24} name="MessageSquare" className="h-6 w-6" />
              </span>
              <h3 className="text-2xl font-bold text-[var(--color-text)]">
                {t('marketing.conversationsTitle')}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                {t('marketing.conversationsDescription')}
              </p>
            </div>

            {/* Interactive Sub-Preview Widget: Multichannel Selector */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 sm:p-4 overflow-hidden w-full">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--color-border)] pb-3">
                <span className="text-xs font-bold text-[var(--color-text)] flex items-center gap-2 shrink-0">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Bandeja Multicanal en vivo
                </span>
                <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto scrollbar-hide snap-rail max-w-full" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedChannel === 'wa'}
                    onClick={() => setSelectedChannel('wa')}
                    className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-colors shrink-0 ${
                      selectedChannel === 'wa' ? 'bg-emerald-600 text-white shadow-xs' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]'
                    }`}
                  >
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedChannel === 'ig'}
                    onClick={() => setSelectedChannel('ig')}
                    className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-colors shrink-0 ${
                      selectedChannel === 'ig' ? 'bg-pink-600 text-white shadow-xs' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]'
                    }`}
                  >
                    Instagram
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedChannel === 'ms'}
                    onClick={() => setSelectedChannel('ms')}
                    className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-colors shrink-0 ${
                      selectedChannel === 'ms' ? 'bg-blue-600 text-white shadow-xs' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]'
                    }`}
                  >
                    Messenger
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs bg-[var(--color-surface)] p-3 rounded-xl border border-[var(--color-border)] overflow-hidden">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs">
                    {selectedChannel === 'wa' ? 'WA' : selectedChannel === 'ig' ? 'IG' : 'MS'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-[var(--color-text)] block truncate">
                      {selectedChannel === 'wa'
                        ? 'Camila Torres (WhatsApp)'
                        : selectedChannel === 'ig'
                        ? '@camilastyle (DM)'
                        : 'Camila Torres (FB)'}
                    </span>
                    <span className="text-[11px] text-[var(--color-text-muted)] block truncate">
                      {selectedChannel === 'wa'
                        ? '¿Tienen envío a Cali para hoy?'
                        : selectedChannel === 'ig'
                        ? '¿Cuál es el precio del sérum?'
                        : '¿Puedo pagar contraentrega?'}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-medium text-[var(--color-primary)] bg-[var(--color-primary-light)] px-2 py-0.5 rounded-md shrink-0 self-start sm:self-center">
                  Respondiendo
                </span>
              </div>
            </div>
          </article>

          {/* Bento Card 2: Integrated Catalog (Span 1) */}
          <article className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs transition-all hover:border-[var(--color-primary)]/50">
            <div className="space-y-3">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-xs">
                <Icon size={24} name="Package" className="h-6 w-6" />
              </span>
              <h3 className="text-xl font-bold text-[var(--color-text)]">
                {t('marketing.catalogTitle')}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                {t('marketing.catalogDescription')}
              </p>
            </div>

            {/* Mini Product Preview Widget */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 space-y-2 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                <span className="font-bold text-[var(--color-text)] truncate">Set Facial Botánico Pro</span>
                <span className="font-extrabold font-mono text-[var(--color-primary)] shrink-0">$180.000</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--color-text-muted)]">
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 shrink-0">
                  <Icon size={12} name="CircleCheck" className="h-3 w-3" /> Stock disponible (24)
                </span>
                <span className="bg-[var(--color-surface)] border border-[var(--color-border)] px-1.5 py-0.5 rounded text-[10px] shrink-0">
                  SKU: BOT-01
                </span>
              </div>
            </div>
          </article>

          {/* Bento Card 3: AI Copilot (Span 1) */}
          <article className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs transition-all hover:border-[var(--color-primary)]/50">
            <div className="space-y-3">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-xs">
                <Icon size={24} name="Bot" className="h-6 w-6" />
              </span>
              <h3 className="text-xl font-bold text-[var(--color-text)]">
                {t('marketing.assistantTitle')}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                {t('marketing.assistantDescription')}
              </p>
            </div>

            {/* AI Guardrails Sub-widget */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 space-y-1.5 overflow-hidden">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <Icon size={16} name="ShieldCheck" className="h-4 w-4 shrink-0" />
                <span>Reglas de Negocio & Handoff</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
                "Cualquier consulta sobre negociaciones al por mayor se transfiere automáticamente al equipo humano."
              </p>
            </div>
          </article>

          {/* Bento Card 4: Order Management (Span 2) */}
          <article className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs md:col-span-2 transition-all hover:border-[var(--color-primary)]/50">
            <div className="space-y-3 max-w-xl">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-xs">
                <Icon size={24} name="ShoppingBag" className="h-6 w-6" />
              </span>
              <h3 className="text-2xl font-bold text-[var(--color-text)]">
                {t('marketing.ordersTitle')}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                {t('marketing.ordersDescription')}
              </p>
            </div>

            {/* Order Timeline Preview */}
            <div className="mt-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 sm:p-4 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--color-text)] pb-3 border-b border-[var(--color-border)]">
                <span>Pedido #3049 • Sofía Gómez</span>
                <span className="text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-md text-[10px] shrink-0">
                  Pagado y Despachado
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2 text-center text-xs">
                <div className="bg-[var(--color-surface)] p-2 rounded-xl border border-[var(--color-border)] min-w-0">
                  <span className="block text-[9px] sm:text-[10px] text-[var(--color-text-muted)] truncate">1. Creación</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 text-[10px] sm:text-xs truncate block">Completado</span>
                </div>
                <div className="bg-[var(--color-surface)] p-2 rounded-xl border border-[var(--color-border)] min-w-0">
                  <span className="block text-[9px] sm:text-[10px] text-[var(--color-text-muted)] truncate">2. Pago</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 text-[10px] sm:text-xs truncate block">Confirmado</span>
                </div>
                <div className="bg-[var(--color-surface)] p-2 rounded-xl border border-[var(--color-border)] min-w-0">
                  <span className="block text-[9px] sm:text-[10px] text-[var(--color-text-muted)] truncate">3. Guía</span>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400 text-[10px] sm:text-xs flex items-center justify-center gap-0.5 sm:gap-1 truncate">
                    <Icon size={12} name="Sparkles" className="h-3 w-3 shrink-0" /> Generada
                  </span>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};
