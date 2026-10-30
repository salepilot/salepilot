/* eslint-disable i18next/no-literal-string */
import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Icon } from '@/shared/ui';

export const FaqSection = () => {
  const { t } = useTranslation();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: t('marketing.faqQ1') || '¿Necesito conocimientos técnicos para configurar SalePilot?',
      a: t('marketing.faqA1') || 'No. SalePilot está diseñado para que cualquier equipo comercial o emprendedor lo configure en minutos. Solo conectas tus canales sociales, subes tu catálogo en CSV o manualmente, y listo.',
    },
    {
      q: t('marketing.faqQ2') || '¿Cómo funciona la integración con WhatsApp e Instagram?',
      a: t('marketing.faqA2') || 'Centralizamos todos los chats en una sola bandeja de entrada multicanal. Tu equipo y tu asistente de IA pueden responder con productos del catálogo en tiempo real.',
    },
    {
      q: t('marketing.faqQ3') || '¿El asistente de IA reemplaza a mis vendedores humanos?',
      a: t('marketing.faqA3') || 'No, actúa como un copiloto comercial. Califica prospectos, responde preguntas frecuentes y recomienda productos. Cuando el cliente requiere atención personalizada, transfiere el chat al asesor adecuado.',
    },
    {
      q: t('marketing.faqQ4') || '¿Puedo conectar mi catálogo de productos existente?',
      a: t('marketing.faqA4') || 'Sí. Puedes importar tu catálogo en formato CSV o crear productos directamente desde el panel. Incluye imágenes, variaciones, precios y control de stock.',
    },
    {
      q: t('marketing.faqQ5') || '¿Qué sucede si pierdo la conexión a internet?',
      a: t('marketing.faqA5') || 'SalePilot cuenta con sincronización resiliente. Los cambios locales se guardan y se sincronizan automáticamente tan pronto como te reconectes.',
    },
  ];

  const toggleFaq = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <section id="faq" className="scroll-mt-12 py-16 sm:py-24 bg-[var(--color-surface-subtle)]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 text-center">
          <p className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
            <Icon name="HelpCircle" size="xs" />
            {t('marketing.faqEyebrow') || 'Dudas frecuentes'}
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
            {t('marketing.faqTitle') || 'Todo lo que necesitas saber antes de empezar'}
          </h2>
        </div>

        <div className="space-y-3.5">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={faq.q}
                className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(idx)}
                  aria-expanded={isOpen}
                  className="touch-target flex w-full items-center justify-between p-5 text-left text-sm sm:text-base font-bold text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                >
                  <span className="pr-4">{faq.q}</span>
                  <Icon
                    name="ChevronDown"
                    size="sm"
                    className={`shrink-0 text-[var(--color-text-muted)] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[var(--color-primary)]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs sm:text-sm leading-relaxed text-[var(--color-text-muted)] border-t border-[var(--color-border)]/50">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
