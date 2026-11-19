import { Fingerprint, History, Trash2, icons } from 'lucide-react';
import { registerIcons } from '../atoms/iconRegistry';

/**
 * Todo `lucide-react` por nombre, más los tres iconos que la versión instalada exporta pero no incluye en `icons`.
 * Solo lo importa el panel de negocio (su `Icon` resuelve nombres de la API y de la configuración).
 */
registerIcons({ ...icons, Trash2, Fingerprint, History });
