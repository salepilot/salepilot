import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Card, Button, Badge } from '../components/ui';
import { ArrowRight, Lock, User as UserIcon } from 'lucide-react';

export const Login = () => {
  const [email, setEmail] = useState(() => {
    return localStorage.getItem('salepilot_remembered_username') || '';
  });
  const [password, setPassword] = useState('');
  const [rememberUser, setRememberUser] = useState<boolean>(() => {
    return localStorage.getItem('salepilot_remember_user') === 'true';
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Por favor completa todos los campos.');
      return;
    }

    setIsLoading(true);
    setError('');

    // Persist remembered username (only the username/email, never password)
    if (rememberUser) {
      localStorage.setItem('salepilot_remember_user', 'true');
      localStorage.setItem('salepilot_remembered_username', email.trim());
    } else {
      localStorage.removeItem('salepilot_remember_user');
      localStorage.removeItem('salepilot_remembered_username');
    }

    setTimeout(async () => {
      const success = await login(email, password);
      setIsLoading(false);
      if (success) {
        navigate('/');
      } else {
        setError('Credenciales inválidas. Verifica tu usuario y contraseña.');
      }
    }, 400);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 pb-20">
      <Card className="w-full max-w-sm p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-1">
          <Badge variant="info" className="mb-1">Acceso Seguro</Badge>
          <h2 className="text-2xl font-extrabold text-gray-900">Bienvenido a SalePilot</h2>
          <p className="text-xs text-gray-500">Inicia sesión con tus credenciales de tienda</p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-semibold text-center border border-red-100">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
              Usuario o Correo Electrónico
            </label>
            <div className="relative">
              <input 
                type="text" 
                placeholder="ejemplo@empresa.com" 
                value={email} 
                onChange={e => setEmail(e.target.value)} 
                className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm bg-white" 
                required
                autoComplete="username"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
              Contraseña
            </label>
            <div className="relative">
              <input 
                type="password" 
                placeholder="••••••••" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm bg-white" 
                required
                autoComplete="current-password"
              />
            </div>
          </div>

          {/* Recordar Usuario (Solo el usuario, no la contraseña) */}
          <div className="flex items-center justify-between text-xs pt-0.5">
            <label className="flex items-center gap-2 cursor-pointer select-none text-gray-700 hover:text-gray-900">
              <input
                type="checkbox"
                checked={rememberUser}
                onChange={e => setRememberUser(e.target.checked)}
                className="w-4 h-4 rounded text-primary focus:ring-primary border-gray-300 cursor-pointer"
              />
              <span className="font-medium">Recordar usuario</span>
            </label>
          </div>

          <Button 
            variant="primary" 
            fullWidth 
            isLoading={isLoading} 
            type="submit"
            className="mt-2"
          >
            Iniciar Sesión
          </Button>
        </form>

        {/* Link directo hacia Registro */}
        <div className="text-center pt-3 border-t border-gray-100 text-xs text-gray-600">
          <span>¿No tienes una cuenta aún? </span>
          <Link 
            to="/register" 
            className="font-bold text-primary hover:underline inline-flex items-center gap-0.5"
          >
            <span>Regístrate gratis</span>
            <ArrowRight size={12} />
          </Link>
        </div>
      </Card>
    </div>
  );
};
