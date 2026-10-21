import { useState } from 'react';
import { Button, Card } from '../components/ui';

export const BotConfigDetail = () => {
  const [channel, setChannel] = useState('WhatsApp');
  const [welcomeMessage, setWelcomeMessage] = useState("¡Hola! Bienvenido a SalePilot, ¿en qué podemos ayudarte hoy?");
  const [isSaving, setIsSaving] = useState(false);
  const [quickReplies] = useState([
      { id: '1', shortcut: '/precio', text: 'Nuestros planes comienzan desde $29/mes.' },
      { id: '2', shortcut: '/envio', text: 'El tiempo de envío es de 2 a 3 días hábiles.' }
  ]);

  const previewColors: Record<string, string> = {
      'WhatsApp': 'bg-green-100',
      'Facebook Messenger': 'bg-blue-100',
      'Instagram Direct': 'bg-pink-100'
  };

  const handleSave = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      alert('Configuración de bot actualizada');
    }, 600);
  };

  return (
    <div className="space-y-6 pb-20">
      <div>
        <h1 className="text-2xl font-bold">Configuración de Bot</h1>
        <p className="text-sm text-gray-500">Personaliza respuestas, tono y vista previa por canal</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form Section */}
        <Card className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700">Canal</label>
            <select value={channel} onChange={(e) => setChannel(e.target.value)} className="w-full mt-1.5 p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm bg-white">
                <option>WhatsApp</option>
                <option>Facebook Messenger</option>
                <option>Instagram Direct</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700">Mensaje de Bienvenida</label>
            <textarea value={welcomeMessage} onChange={(e) => setWelcomeMessage(e.target.value)} className="w-full mt-1.5 p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm" rows={3} />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700">Biblioteca de Respuestas Rápidas</label>
            <div className="space-y-2 mt-2">
                {quickReplies.map(qr => (
                    <div key={qr.id} className="flex gap-2">
                        <input value={qr.shortcut} className="w-1/3 p-2.5 rounded-xl border border-gray-200 text-sm font-mono bg-gray-50" readOnly />
                        <input value={qr.text} className="w-2/3 p-2.5 rounded-xl border border-gray-200 text-sm bg-gray-50" readOnly />
                    </div>
                ))}
                <button className="text-primary text-sm font-semibold hover:underline pt-1">+ Agregar respuesta rápida</button>
            </div>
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

        {/* Live Preview Section */}
        <div className="space-y-3">
          <h2 className="text-base font-bold text-gray-800">Vista Previa en Vivo ({channel})</h2>
          <div className={`p-6 rounded-3xl h-72 shadow-inner border border-gray-200 flex flex-col justify-end ${previewColors[channel] || 'bg-gray-100'}`}>
              <div className="bg-white p-3.5 rounded-2xl rounded-bl-none shadow-md text-sm max-w-[85%] text-gray-800">
                  {welcomeMessage}
              </div>
          </div>
          <p className="text-xs text-gray-400 italic">Así verá el usuario final tu mensaje en la aplicación de mensajería.</p>
        </div>
      </div>
    </div>
  );
};
