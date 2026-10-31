import { Outlet } from 'react-router-dom';
import { BotWorkspaceProvider } from '@/features/bot';

/**
 * Layout sin ruta propia de la ficha y la prueba del bot: mantiene el workspace montado al pasar de
 * una a otra para conservar el borrador y la conversación. Protegido en el router antes de montarse.
 */
export const BotWorkspaceLayout = () => (
  <BotWorkspaceProvider>
    <Outlet />
  </BotWorkspaceProvider>
);
