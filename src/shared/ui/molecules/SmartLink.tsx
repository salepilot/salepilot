import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';

/** Enlace interno del panel. Las rutas se cargan al navegar (carga diferida de React Router). */
export const SmartLink: React.FC<LinkProps> = (props) => <Link {...props} />;
