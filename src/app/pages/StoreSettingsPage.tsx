import { useState } from 'react';
import { ExternalLink, ShoppingBag, Store, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { Button, Card, Badge } from '@/shared/ui';
import { useAuth } from '@/features/auth';

export const StoreSettingsPage = () => {
  const { user } = useAuth();
  const userRole = user?.role || 'viewer';
  const isReadOnly = userRole === 'viewer' || userRole === 'agent';
  const tenantSlug = user?.tenantId || 'demo';

  const [publishStatus] = useState<'published' | 'draft'>('published');

  // Build public store URL using current port or default
  const port = window.location.port ? `:${window.location.port}` : '';
  const storeUrl = `${window.location.protocol}//${tenantSlug}.localhost${port}`;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[var(--color-text)] flex items-center gap-2">
            <Store className="w-7 h-7 text-[var(--color-primary)]" />
            Configuración de la Tienda
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Gestiona la presencia pública, catálogo y marca de tu tienda virtual.
          </p>
        </div>

        <a
          href={storeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--color-primary)] text-white font-bold text-sm rounded-xl hover:opacity-90 transition-opacity shadow-md"
        >
          <ExternalLink className="w-4 h-4" />
          <span>Ver mi tienda</span>
        </a>
      </div>

      {isReadOnly && (
        <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-center gap-3 text-amber-800 dark:text-amber-200 text-sm">
          <ShieldAlert className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Tu rol actual ({userRole}) te permite visualizar este panel en modo solo lectura.
          </span>
        </div>
      )}

      {/* Overview Card */}
      <Card className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
          <div>
            <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider block">
              Estado de publicación
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="font-extrabold text-lg text-[var(--color-text)]">
                {user?.companyName || 'Mi Tienda Virtual'}
              </span>
              <Badge variant={publishStatus === 'published' ? 'success' : 'warning'}>
                {publishStatus === 'published' ? 'Publicada' : 'Borrador'}
              </Badge>
            </div>
          </div>

          <div className="text-xs text-[var(--color-text-muted)]">
            URL Pública:{' '}
            <a
              href={storeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--color-primary)] font-bold underline"
            >
              {storeUrl}
            </a>
          </div>
        </div>

        {/* Requirements Checklist */}
        <div className="space-y-4">
          <h2 className="text-base font-bold text-[var(--color-text)]">
            Requisitos de publicación de tienda
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Datos legales y políticas de tienda (NIT, Dirección, PQR)</span>
            </div>
            <div className="p-3 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>1 método de entrega configurado (Envío nacional)</span>
            </div>
            <div className="p-3 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>1 método de pago habilitado (Bancario / Contraentrega)</span>
            </div>
            <div className="p-3 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Al menos 1 producto publicado en el catálogo</span>
            </div>
          </div>
        </div>

        {/* Notice for session 11B */}
        <div className="p-4 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] text-center space-y-2">
          <ShoppingBag className="w-8 h-8 text-[var(--color-primary)] mx-auto" />
          <h3 className="font-bold text-sm text-[var(--color-text)]">
            Personalización de marca e identidad visual
          </h3>
          <p className="text-xs text-[var(--color-text-muted)] max-w-lg mx-auto">
            La edición completa de banners, colores de marca, políticas personalizadas y dominio propio estará disponible en el módulo de gestión de tienda (Sesión 11B).
          </p>
          {!isReadOnly && (
            <div className="pt-2">
              <Button size="sm" variant="secondary" onClick={() => window.open(storeUrl, '_blank')}>
                Probar tienda pública
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
