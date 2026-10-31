import { Icon, type IconName } from '@/shared/ui';

export interface LandingSectionIntroProps {
  /** Id del `h2`, que la sección usa en su `aria-labelledby`. */
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  /** Cuando se indica, el antetítulo se dibuja como distintivo con el icono (calculadora y FAQ). */
  icon?: IconName;
}

/**
 * Encabezado de una sección de la landing: antetítulo, `h2` y descripción. Las cinco secciones de
 * contenido lo comparten para que el tamaño, el interlineado y el ancho de lectura no cambien de
 * una a otra; el distintivo con icono es la única variante.
 */
export const LandingSectionIntro = ({ id, eyebrow, title, description, icon }: LandingSectionIntroProps) => (
  <div className="mx-auto mb-10 max-w-3xl text-center sm:mb-12">
    {icon ? (
      <p className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
        <Icon size={14} name={icon} className="h-3.5 w-3.5" />
        {eyebrow}
      </p>
    ) : (
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-primary)]">{eyebrow}</p>
    )}
    <h2 id={id} className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
      {title}
    </h2>
    {description && (
      <p className="mt-4 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">{description}</p>
    )}
  </div>
);
