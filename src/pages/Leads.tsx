import { QuickActions } from '../components/QuickActions';

export const Leads = () => (
  <div className="h-full flex flex-col">
    <h1 className="text-2xl font-bold mb-4">Conversaciones</h1>
    <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="bg-gray-100 p-3 rounded-lg w-fit text-sm">Hola, tengo una duda sobre...</div>
        <div className="bg-indigo-600 text-white p-3 rounded-lg w-fit ml-auto text-sm">¡Hola! ¿En qué puedo ayudarte hoy?</div>
      </div>
      <div className="p-3 bg-indigo-50 text-indigo-800 text-xs italic">
        Sugerencia IA: "¿Enviar catálogo de 'Suscripción Premium'?"
      </div>
      <QuickActions />
      <div className="p-4 border-t border-gray-100">
        <input type="text" placeholder="Escribe un mensaje..." className="w-full p-3 rounded-xl border border-gray-200" />
      </div>
    </div>
  </div>
);
