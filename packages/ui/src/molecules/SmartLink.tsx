import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';

/** Enlace interno del panel. Las rutas se cargan al navegar (carga diferida de React Router). */
export const SmartLink = React.forwardRef<HTMLAnchorElement, LinkProps>((props, ref) => <Link ref={ref} {...props} />);
// eslint-disable-next-line i18next/no-literal-string -- nombre del componente para las herramientas de desarrollo
SmartLink.displayName = 'SmartLink';
