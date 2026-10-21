import { Card } from '../components/ui';
import { MessageSquare, ShoppingBag, Database, CreditCard } from 'lucide-react';

export const HelpPage = () => (
  <div className="space-y-6 max-w-2xl mx-auto pb-24">
    <div>
      <h1 className="text-2xl font-bold">Centro de Ayuda</h1>
      <p className="text-sm text-gray-500">Guía rápida de integración y configuración de SalePilot</p>
    </div>
    
    <div className="space-y-4">
      <Card className="flex items-start gap-4">
        <div className="p-3 bg-indigo-50 text-primary rounded-xl flex-shrink-0">
          <MessageSquare size={22} />
        </div>
        <div className="space-y-1">
          <h3 className="font-bold text-base text-gray-900">1. Conecta tus Canales</h3>
          <p className="text-gray-600 text-sm leading-relaxed">
            Ve a la sección de <span className="font-semibold text-primary">Bots</span>. Selecciona el canal (WhatsApp, Facebook o Instagram) y sigue los pasos para vincular tu cuenta oficial de Meta.
          </p>
        </div>
      </Card>

      <Card className="flex items-start gap-4">
        <div className="p-3 bg-indigo-50 text-primary rounded-xl flex-shrink-0">
          <ShoppingBag size={22} />
        </div>
        <div className="space-y-1">
          <h3 className="font-bold text-base text-gray-900">2. Importa tu Catálogo</h3>
          <p className="text-gray-600 text-sm leading-relaxed">
            En la sección de <span className="font-semibold text-primary">Catálogo</span>, utiliza el botón "CSV" para cargar tus productos y stock de forma masiva, o añade artículos individuales.
          </p>
        </div>
      </Card>

      <Card className="flex items-start gap-4">
        <div className="p-3 bg-indigo-50 text-primary rounded-xl flex-shrink-0">
          <Database size={22} />
        </div>
        <div className="space-y-1">
          <h3 className="font-bold text-base text-gray-900">3. Vincula Odoo ERP</h3>
          <p className="text-gray-600 text-sm leading-relaxed">
            Sincroniza tus órdenes e inventario en tiempo real conectando tus credenciales de Odoo desde el catálogo o los ajustes de la plataforma.
          </p>
        </div>
      </Card>

      <Card className="flex items-start gap-4">
        <div className="p-3 bg-indigo-50 text-primary rounded-xl flex-shrink-0">
          <CreditCard size={22} />
        </div>
        <div className="space-y-1">
          <h3 className="font-bold text-base text-gray-900">4. Activa tu Suscripción</h3>
          <p className="text-gray-600 text-sm leading-relaxed">
            Elige el plan ideal según tu volumen de ventas y cantidad de bots en la sección <span className="font-semibold text-primary">Suscripción</span>.
          </p>
        </div>
      </Card>
    </div>
  </div>
);
