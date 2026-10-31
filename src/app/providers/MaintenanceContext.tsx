import React, { createContext, useContext } from 'react';
import type { MaintenanceWindow } from '../surface';

const MaintenanceContext = createContext<MaintenanceWindow | null>(null);

export const MaintenanceProvider: React.FC<{ value: MaintenanceWindow | null; children: React.ReactNode }> = ({
  value,
  children,
}) => <MaintenanceContext.Provider value={value}>{children}</MaintenanceContext.Provider>;

/** Ventana de mantenimiento que publica el servidor (activa o programada). */
export const useMaintenance = (): MaintenanceWindow | null => useContext(MaintenanceContext);
