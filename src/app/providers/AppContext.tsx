import { createContext, useContext, useState } from 'react';

type AppContextType = {
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider = ({ children }: { children: React.ReactNode }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);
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
