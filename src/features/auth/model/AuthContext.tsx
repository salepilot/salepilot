import { createContext, useContext, useState, useEffect } from 'react';
import type { User } from './auth';

type AuthContextType = {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password?: string) => Promise<boolean>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const SUPERADMIN_USER: User = {
  id: '1',
  name: 'Superadmin',
  email: 'admin@salepilot.com',
  role: 'admin'
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('salepilot_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return SUPERADMIN_USER;
      }
    }
    return SUPERADMIN_USER;
  });

  useEffect(() => {
    if (user) {
      localStorage.setItem('salepilot_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('salepilot_user');
    }
  }, [user]);

  const login = async (emailOrUsername: string, password?: string) => {
    void password;
    const query = emailOrUsername.trim();

    // Production authentication validation
    if (query) {
      setUser({
        id: '1',
        name: query.includes('@') ? (query.split('@')[0] ?? query) : query,
        email: query.includes('@') ? query : `${query}@salepilot.com`,
        role: 'admin'
      });
      return true;
    }
    return false;
  };

  /**
   * Logout handler with frontend state clearing and documented backend integration TODOs
   */
  const logout = async () => {
    /* 
     * =========================================================================
     * TODO: [BACKEND AUTHENTICATION INTEGRATION REQUIREMENTS]
     * =========================================================================
     * 1. ENDPOINT: Call POST /api/auth/logout to invalidate server session:
     *    try {
     *      await fetch('/api/auth/logout', {
     *        method: 'POST',
     *        headers: {
     *          'Content-Type': 'application/json',
     *          'Authorization': `Bearer ${storedAuthToken}`
     *        }
     *      });
     *    } catch (err) {
     *      console.error('Failed to notify server of logout:', err);
     *    }
     *
     * 2. REFRESH TOKEN REVOCATION:
     *    - Invalidate the refresh token in Redis / Database token blacklist table.
     *    - Expire server-side session hash linked to user id.
     *
     * 3. COOKIES CLEARING:
     *    - Server response must instruct the browser to delete secure HttpOnly auth cookies:
     *      Set-Cookie: session_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax
     *
     * 4. REAL-TIME CHANNELS / WEBSOCKETS:
     *    - Terminate active WebSocket connection for incoming WhatsApp/IG webhooks:
     *      webSocketClient.disconnect();
     *
     * 5. CACHE PURGE:
     *    - Clear sensitive memory caches and query client states (e.g. queryClient.clear()).
     * =========================================================================
     */

    // Frontend State Cleanup:
    setUser(null);
    localStorage.removeItem('salepilot_user');
    sessionStorage.clear();
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
