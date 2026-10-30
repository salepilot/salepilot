import { useTranslation } from '@/shared/i18n';
import { Icon } from '@/shared/ui';
import type { HelpFaq } from './helpCatalog.constants';

interface HelpFaqListProps {
  items: readonly HelpFaq[];
}

export const HelpFaqList = ({ items }: HelpFaqListProps) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      {items.map((faq) => (
        <details
          key={faq.id}
          className="group overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] shadow-sm transition-colors open:border-[var(--color-border-strong)]"
        >
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 p-4 text-left font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary)] [&::-webkit-details-marker]:hidden">
            <span>{t(faq.questionKey)}</span>
            <Icon
              name="ChevronDown"
              size="sm"
              aria-hidden="true"
              className="shrink-0 text-[var(--color-text-muted)] transition-transform group-open:rotate-180"
            />
          </summary>
          <p className="border-t border-[var(--color-border)] px-4 py-4 text-sm leading-relaxed text-[var(--color-text-muted)]">
            {t(faq.answerKey)}
          </p>
        </details>
      ))}
    </div>
  );
};
