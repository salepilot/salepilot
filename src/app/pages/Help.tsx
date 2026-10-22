import { Card, PageShell } from '@/shared/ui';
import { MessageSquare, ShoppingBag, Database, CreditCard } from 'lucide-react';

export const HelpPage = () => (
  <PageShell
    title="Centro de Ayuda"
    description="Guía rápida de integración y configuración de SalePilot"
  >
    <div className="space-y-4 max-w-2xl mx-auto pb-12">
      <Card className="flex items-start gap-4">
        <div className="p-3 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-xl shrink-0">
          <MessageSquare className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="font-bold text-base text-[var(--color-text)]">1. Conecta tus Canales</h3>
          <p className="text-[var(--color-text-muted)] text-sm leading-relaxed">
            Ve a la sección de <span className="font-semibold text-[var(--color-primary)]">Bots</span>. Selecciona el canal (WhatsApp, Facebook o Instagram) y sigue los pasos para vincular tu cuenta oficial de Meta.
          </p>
        </div>
      </Card>

      <Card className="flex items-start gap-4">
        <div className="p-3 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-xl shrink-0">
          <ShoppingBag className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="font-bold text-base text-[var(--color-text)]">2. Importa tu Catálogo</h3>
          <p className="text-[var(--color-text-muted)] text-sm leading-relaxed">
            En la sección de <span className="font-semibold text-[var(--color-primary)]">Catálogo</span>, utiliza el botón "CSV" para cargar tus productos y stock de forma masiva, o añade artículos individuales.
          </p>
        </div>
      </Card>

      <Card className="flex items-start gap-4">
        <div className="p-3 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-xl shrink-0">
          <Database className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="font-bold text-base text-[var(--color-text)]">3. Vincula Odoo ERP</h3>
          <p className="text-[var(--color-text-muted)] text-sm leading-relaxed">
            Sincroniza tus órdenes e inventario en tiempo real conectando tus credenciales de Odoo desde el catálogo o los ajustes de la plataforma.
          </p>
        </div>
      </Card>

      <Card className="flex items-start gap-4">
        <div className="p-3 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-xl shrink-0">
          <CreditCard className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="font-bold text-base text-[var(--color-text)]">4. Activa tu Suscripción</h3>
          <p className="text-[var(--color-text-muted)] text-sm leading-relaxed">
            Elige el plan ideal según tu volumen de ventas y cantidad de bots en la sección <span className="font-semibold text-[var(--color-primary)]">Suscripción</span>.
          </p>
        </div>
      </Card>
    </div>
  </PageShell>
);
