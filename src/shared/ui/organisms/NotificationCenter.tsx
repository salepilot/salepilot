import { Bell, AlertTriangle, UserPlus } from 'lucide-react';
import { Card, Badge } from '../atoms';

export const NotificationCenter = () => {
  const notifications = [
    { id: 1, type: 'lead', message: 'Nuevo Lead de Alto Valor: Ana García', icon: UserPlus, badge: 'Lead VIP', variant: 'info' as const },
    { id: 2, type: 'stock', message: 'Alerta: Bajo stock en "Suscripción Premium"', icon: AlertTriangle, badge: 'Stock', variant: 'warning' as const }
  ];

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between border-b border-gray-50 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-50 text-primary rounded-xl">
              <Bell size={18} />
            </div>
            <h2 className="text-base font-bold text-gray-900">Centro de Notificaciones</h2>
          </div>
          <Badge variant="info">2 Nuevas</Badge>
      </div>
      <div className="space-y-3">
        {notifications.map(n => (
          <div key={n.id} className="flex items-center justify-between p-3.5 bg-gray-50/80 rounded-xl hover:bg-gray-50 transition-colors">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`p-2 rounded-lg ${n.type === 'stock' ? 'bg-amber-100 text-amber-700' : 'bg-indigo-100 text-primary'}`}>
                <n.icon size={16} />
              </div>
              <p className="text-xs sm:text-sm font-medium text-gray-700 truncate">{n.message}</p>
            </div>
            <Badge variant={n.variant} className="ml-2 flex-shrink-0 text-[10px]">
              {n.badge}
            </Badge>
          </div>
        ))}
      </div>
    </Card>
  );
};
