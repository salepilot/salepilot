import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@/shared/theme';
import { useAuth } from '@/features/auth';
import { Button, Card, Badge } from '@/shared/ui';
import { LogOut, User as UserIcon } from 'lucide-react';

export const Settings = () => {
  const { setPrimaryColor, setLogo } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isSaving, setIsSaving] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setLogo(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      alert('Configuración guardada exitosamente');
    }, 700);
  };

  const handleArchive = () => {
    setIsArchiving(true);
    setTimeout(() => {
      setIsArchiving(false);
      alert('Archivo automático de conversaciones completado');
    }, 1200);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto pb-24">
      <div>
        <h1 className="text-2xl font-bold">Configuración y Marca</h1>
        <p className="text-sm text-gray-500">Personaliza la identidad visual, preferencias regionales y tu cuenta</p>
      </div>

      <Card className="space-y-6">
        {/* Logo Upload */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-gray-700">Logotipo de la Empresa</label>
          <input 
            type="file" 
            accept="image/*" 
            onChange={handleLogoUpload} 
            className="w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-primary hover:file:bg-indigo-100 cursor-pointer" 
          />
        </div>

        {/* Primary Color */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-gray-700">Color Primario de Marca</label>
          <div className="flex items-center gap-3">
            <input 
              type="color" 
              onChange={(e) => setPrimaryColor(e.target.value)} 
              className="w-16 h-12 rounded-xl border border-gray-200 cursor-pointer p-1 bg-white" 
            />
            <span className="text-sm text-gray-500">Selecciona el tono corporativo</span>
          </div>
        </div>

        {/* Regional Settings */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-gray-700">Configuración Regional e Impuestos</label>
          <div className="p-4 bg-gray-50 rounded-xl space-y-4 border border-gray-200">
              <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase">País Principal</label>
                  <select className="mt-1.5 w-full p-3 bg-white rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-primary" defaultValue="Colombia (CO)">
                      <option>Colombia (CO)</option>
                      <option>México (MX)</option>
                      <option>España (ES)</option>
                      <option>Estados Unidos (US)</option>
                      <option>Chile (CL)</option>
                      <option>Perú (PE)</option>
                  </select>
              </div>
              <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase">Impuesto por Defecto (IVA)</label>
                  <select className="mt-1.5 w-full p-3 bg-white rounded-xl border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-primary">
                      <option>IVA 19% (General)</option>
                      <option>IVA 5% (Reducido)</option>
                      <option>Exento (0%)</option>
                  </select>
              </div>
              <div>
                  <label className="flex items-center gap-3 mt-2 text-sm text-gray-700 cursor-pointer">
                      <input type="checkbox" className="w-5 h-5 text-primary rounded border-gray-300 focus:ring-primary" defaultChecked /> 
                      <span>Aplicar retención en la fuente automática (4%)</span>
                  </label>
              </div>
          </div>
        </div>

        {/* Maintenance */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-gray-700">Mantenimiento de Base de Datos</label>
          <Button 
            variant="outline"
            isLoading={isArchiving}
            onClick={handleArchive}
            className="w-full sm:w-auto text-amber-700 border-amber-200 hover:bg-amber-50"
          >
            Archivar conversaciones antiguas (90+ días)
          </Button>
        </div>

        <Button 
          variant="primary" 
          isLoading={isSaving} 
          onClick={handleSave} 
          fullWidth
        >
          Guardar Cambios
        </Button>
      </Card>

      {/* Account and Session Card */}
      <Card className="p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
          <UserIcon size={18} className="text-primary" />
          <span>Sesión y Cuenta</span>
        </h2>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 bg-gray-50 rounded-xl">
          <div>
            <p className="font-bold text-sm text-gray-900">{user?.name || 'Administrador Principal'}</p>
            <p className="text-xs text-gray-500">{user?.email || 'admin@salepilot.com'}</p>
          </div>
          <Badge variant="info" className="capitalize">
            {user?.role === 'owner' ? 'Propietario' : user?.role === 'admin' ? 'Administrador' : user?.role === 'agent' ? 'Agente' : 'Visualizador'}
          </Badge>
        </div>

        <Button
          variant="danger"
          fullWidth
          onClick={handleLogout}
          className="!py-2.5 text-xs flex items-center justify-center gap-1.5"
        >
          <LogOut size={15} />
          <span>Cerrar Sesión</span>
        </Button>
      </Card>
    </div>
  );
};
