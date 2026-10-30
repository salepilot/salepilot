import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { Icon, type IconName } from './Icon';
import { EXTERNAL_LINK_REL, EXTERNAL_LINK_TARGET, TEXT_LINK_BASE, TEXT_LINK_STANDALONE, TEXT_LINK_TONES, TEXT_LINK_UNDERLINE, TEXT_LINK_WITH_ICON } from './textLink.styles';

interface TextLinkBase {
  /** `primary` usa el color de marca; `inherit` toma el del texto que lo rodea (avisos de color propio). */
  tone?: keyof typeof TEXT_LINK_TONES;
  /** Subrayado: `hover` (por defecto) o `always` para enlaces dentro de una frase. Con `tone="inherit"` siempre se subraya. */
  underline?: keyof typeof TEXT_LINK_UNDERLINE;
  /** Icono de acción al final (p. ej. `ArrowRight`); decorativo. */
  trailingIcon?: IconName;
  /** Enlace aislado (no dentro de un párrafo): reserva el área táctil mínima de 44 px. */
  standalone?: boolean;
  /** Abre en otra pestaña con `rel` seguro y lo anuncia a lectores de pantalla. */
  external?: boolean;
  className?: string;
}

type InternalProps = TextLinkBase & Omit<LinkProps, 'className' | 'target' | 'rel'>;
type AnchorProps = TextLinkBase &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'target' | 'rel' | 'href'> & { href: string };

export type TextLinkProps = InternalProps | AnchorProps;

/**
 * Texto enlazado: negrita y color de marca, subrayado al pasar el cursor (o siempre en frases), foco
 * visible y contraste de marca. `to` navega dentro de la app; `href` va a una URL (descarga o sitio externo).
 * Para acciones con apariencia de botón usa `LinkButton`.
 */
export const TextLink = React.forwardRef<HTMLAnchorElement, TextLinkProps>((props, ref) => {
  const { t } = useTranslation();
  const { tone = 'primary', standalone = false, external = false, underline = 'hover', trailingIcon, className = '', children, ...rest } = props;
  const underlineClass = tone === 'inherit' ? TEXT_LINK_UNDERLINE.always : TEXT_LINK_UNDERLINE[underline];
  const layoutClass = standalone ? TEXT_LINK_STANDALONE : trailingIcon ? TEXT_LINK_WITH_ICON : '';
  const classes = `${TEXT_LINK_BASE} ${TEXT_LINK_TONES[tone]} ${underlineClass} ${layoutClass} ${className}`;
  const externalProps = external ? { target: EXTERNAL_LINK_TARGET, rel: EXTERNAL_LINK_REL } : {};
  const content = (
    <>
      {children}
      {trailingIcon && <Icon name={trailingIcon} size={14} aria-hidden="true" className="shrink-0" />}
      {external && <span className="sr-only"> {t('common.opensInNewTab')}</span>}
    </>
  );

  if ('to' in rest) {
    return (
      <Link ref={ref} className={classes} {...externalProps} {...rest}>
        {content}
      </Link>
    );
  }
  return (
    <a ref={ref} className={classes} {...externalProps} {...rest}>
      {content}
    </a>
  );
});

// eslint-disable-next-line i18next/no-literal-string -- nombre del componente para las herramientas de desarrollo
TextLink.displayName = 'TextLink';
