import { Activity, Server, Clock, Database, CheckCircle2 } from 'lucide-react';
import { Card, Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui';

export const AppHealth = () => {
  const metrics = [
    { name: 'Tiempo de Carga (Frontend)', value: '0.4s', status: 'optimal', icon: Clock },
    { name: 'Latencia API Odoo ERP', value: '145ms', status: 'optimal', icon: Database },
    { name: 'Latencia API Meta (WhatsApp/IG)', value: '210ms', status: 'optimal', icon: Server },
    { name: 'Uso de Memoria', value: '42%', status: 'optimal', icon: Activity },
  ];

  const serviceEndpoints = [
    { service: 'Meta Cloud API (WhatsApp Webhooks)', status: 'Operativo', latency: '210ms', uptime: '99.98%' },
    { service: 'Odoo XML-RPC Connector', status: 'Operativo', latency: '145ms', uptime: '99.95%' },
    { service: 'Servicio de IA (Generación/Resumen)', status: 'Operativo', latency: '320ms', uptime: '99.99%' },
    { service: 'Base de Datos de Sesiones y Leads', status: 'Operativo', latency: '18ms', uptime: '100%' },
  ];

  return (
    <div className="space-y-6 max-w-4xl pb-24">
      <div>
        <h1 className="text-2xl font-bold">Estado del Sistema (App Health)</h1>
        <p className="text-sm text-gray-500">Diagnóstico de rendimiento y disponibilidad de servicios</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {metrics.map((m, idx) => (
          <Card key={idx} className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-indigo-50 text-primary rounded-xl flex-shrink-0">
                <m.icon size={22} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-gray-500">{m.name}</h3>
                <p className="text-xl sm:text-2xl font-extrabold text-gray-900 mt-0.5">{m.value}</p>
              </div>
            </div>
            <Badge variant="success">Óptimo</Badge>
          </Card>
        ))}
      </div>

      {/* Centralized Mobile-First Table Component */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-gray-900">Endpoints y Servicios Integrados</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Servicio</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Latencia</TableHead>
              <TableHead>Uptime (30d)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {serviceEndpoints.map((ep, idx) => (
              <TableRow key={idx}>
                <TableCell className="font-semibold text-gray-900 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-green-500 flex-shrink-0" />
                  <span>{ep.service}</span>
                </TableCell>
                <TableCell>
                  <Badge variant="success">{ep.status}</Badge>
                </TableCell>
                <TableCell className="font-mono text-xs">{ep.latency}</TableCell>
                <TableCell className="font-mono text-xs text-gray-500">{ep.uptime}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
