/* eslint-disable i18next/no-literal-string */
import { createContext, useContext } from 'react';
import { usePersistentSelection } from '@/shared/hooks';

type AppContextType = {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider = ({ children }: { children: React.ReactNode }) => {
  const [sidebarState, setSidebarState] = usePersistentSelection(
    'salepilot.ui.sidebar',
    ['open', 'closed'],
    'open',
  );
  const isSidebarOpen = sidebarState === 'open';
  const toggleSidebar = () => setSidebarState(isSidebarOpen ? 'closed' : 'open');
  return (
    <AppContext.Provider value={{ isSidebarOpen, toggleSidebar }}>
      {children}
    </AppContext.Provider>
  );
};

const MISSING_PROVIDER = 'useApp requiere AppProvider';

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error(MISSING_PROVIDER);
  return context;
};
