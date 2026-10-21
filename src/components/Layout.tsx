import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, MessageSquareText, Bot, Store, Settings, HelpCircle, Users, Activity, Menu, X, CreditCard, LogOut } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useTheme } from '../context/ThemeContext';
import { TrialManagerBanner } from './TrialManagerBanner';
import { useAuth } from '../context/AuthContext';

const cn = (...inputs: (string | undefined | null | false)[]) => twMerge(clsx(inputs));

export const Layout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logo } = useTheme();
  const { logout, user } = useAuth();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const primaryNav = [
    { path: '/', name: 'Inicio', icon: LayoutDashboard },
    { path: '/conversations', name: 'Chats', icon: MessageSquareText },
    { path: '/catalog', name: 'Catálogo', icon: Store },
    { path: '/bots', name: 'Bots', icon: Bot },
  ];

  const secondaryNav = [
    { path: '/subscription', name: 'Suscripción', icon: CreditCard },
    { path: '/help', name: 'Ayuda', icon: HelpCircle },
    { path: '/settings', name: 'Configuración', icon: Settings },
    { path: '/team', name: 'Equipo', icon: Users },
    { path: '/health', name: 'Estado', icon: Activity },
  ];

  const handleLogout = async () => {
    setIsMoreOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex flex-col h-screen bg-bg-app text-gray-900 pb-16">
      {/* Top Mobile-First Free Trial Standard Banner */}
      <TrialManagerBanner />

      <main className="flex-1 overflow-y-auto p-4 md:p-8">
        <Outlet />
      </main>

      {/* More Menu Modal / Bottom Sheet */}
      {isMoreOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex flex-col justify-end" onClick={() => setIsMoreOpen(false)}>
          <div className="bg-white rounded-t-3xl p-6 space-y-4 animate-in fade-in slide-in-from-bottom duration-200" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div>
                <h3 className="font-bold text-lg">Más Opciones</h3>
                <p className="text-xs text-gray-500">Módulos avanzados y configuración</p>
              </div>
              <button onClick={() => setIsMoreOpen(false)} className="p-1.5 rounded-full hover:bg-gray-100">
                <X size={20} />
              </button>
            </div>

            {/* Clean User Account Card */}
            <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'S'}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-gray-900 truncate">{user?.name || 'Superadmin'}</p>
                  <p className="text-xs text-gray-500 truncate">{user?.email || 'admin@salepilot.com'}</p>
                </div>
              </div>
              <span className="px-2.5 py-1 bg-indigo-50 text-primary rounded-full text-xs font-bold flex-shrink-0">
                Superadmin
              </span>
            </div>

            {/* Navigation Grid */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              {secondaryNav.map(item => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMoreOpen(false)}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-xl border transition-colors",
                    location.pathname === item.path
                      ? "border-primary bg-indigo-50/50 text-primary font-semibold"
                      : "border-gray-100 bg-gray-50 text-gray-700 hover:bg-gray-100"
                  )}
                >
                  <item.icon size={20} className="text-gray-600" />
                  <span className="text-sm font-semibold truncate">{item.name}</span>
                </Link>
              ))}
            </div>

            {/* Logout Action Button */}
            <div className="pt-2 border-t border-gray-100">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 p-3 text-red-600 bg-red-50 hover:bg-red-100 rounded-xl font-bold text-xs transition-colors active:scale-98 cursor-pointer"
              >
                <LogOut size={16} />
                <span>Cerrar Sesión</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex justify-around p-2 z-40 shadow-lg">
        {primaryNav.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={cn(
              "flex flex-col items-center gap-1 px-3 py-1 rounded-xl transition-colors",
              location.pathname === item.path
                ? "text-primary font-semibold"
                : "text-gray-400 hover:text-primary"
            )}
          >
            <item.icon size={22} />
            <span className="text-[10px]">{item.name}</span>
          </Link>
        ))}
        <button
          onClick={() => setIsMoreOpen(true)}
          className={cn(
            "flex flex-col items-center gap-1 px-3 py-1 rounded-xl transition-colors",
            isMoreOpen || secondaryNav.some(i => location.pathname === i.path)
              ? "text-primary font-semibold"
              : "text-gray-400 hover:text-primary"
          )}
        >
          <Menu size={22} />
          <span className="text-[10px]">Más</span>
        </button>
      </nav>
    </div>
  );
};
