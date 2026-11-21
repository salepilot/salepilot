import React from 'react';

export interface AuthCardHeaderProps {
  /** Título del paso (`h1`): recibe el foco al cambiar de paso. */
  title: string;
  /** Línea de apoyo bajo el título. */
  subtitle?: string | undefined;
  /** Progreso del flujo (por ejemplo, «Paso 2 de 3»), encima del título. */
  progress?: string | undefined;
  headingRef?: React.Ref<HTMLHeadingElement>;
  className?: string;
}

/**
 * Cabecera centrada de las tarjetas de acceso (iniciar sesión, registro, recuperación, invitación y
 * restablecer): una sola tipografía y un solo espaciado. La referencia es el acceso (patrón A1).
 */
export const AuthCardHeader: React.FC<AuthCardHeaderProps> = ({ title, subtitle, progress, headingRef, className = '' }) => (
  <header className={`text-center space-y-stack-sm ${className}`}>
    {progress && <p className="text-xs text-[var(--color-text-muted)]">{progress}</p>}
    <h1 ref={headingRef} tabIndex={-1} className="break-words text-2xl font-extrabold text-[var(--color-text)] outline-none">
      {title}
    </h1>
    {subtitle && <p className="text-xs text-[var(--color-text-muted)]">{subtitle}</p>}
  </header>
);
