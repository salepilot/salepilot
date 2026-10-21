import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Card, Button, Badge } from '../components/ui';
import { ArrowLeft, CheckCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    // Persist remembered username if registering
    localStorage.setItem('salepilot_remember_user', 'true');
    localStorage.setItem('salepilot_remembered_username', email.trim());

    setTimeout(async () => {
      await login(email, password);
      setIsLoading(false);
      navigate('/');
    }, 600);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 pb-20">
      <Card className="w-full max-w-sm p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="text-center space-y-1">
          <Badge variant="success" className="mb-1">Prueba Gratuita 7 Días</Badge>
          <h2 className="text-2xl font-extrabold text-gray-900">Crear Cuenta</h2>
          <p className="text-xs text-gray-500">Prueba 7 días sin costo con 1 Bot de WhatsApp</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Nombre Completo</label>
            <input 
              type="text" 
              placeholder="Ej. Carlos Martínez" 
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm bg-white" 
              required 
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Correo Electrónico</label>
            <input 
              type="email" 
              placeholder="carlos@empresa.com" 
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm bg-white" 
              required 
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Contraseña</label>
            <input 
              type="password" 
              placeholder="••••••••" 
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm bg-white" 
              required 
            />
          </div>
          <Button 
            variant="primary" 
            fullWidth 
            isLoading={isLoading} 
            type="submit"
            className="mt-2"
          >
            Registrarse y Comenzar Prueba
          </Button>
        </form>

        {/* Link directo hacia Iniciar Sesión */}
        <div className="text-center pt-3 border-t border-gray-100 text-xs text-gray-600">
          <span>¿Ya tienes una cuenta registrada? </span>
          <Link 
            to="/login" 
            className="font-bold text-primary hover:underline inline-flex items-center gap-0.5"
          >
            <span>Inicia sesión</span>
          </Link>
        </div>
      </Card>
    </div>
  );
};
