import React from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LinkButton,
  SafeHtml,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui';
import { BrandLogo } from '@/shared/ui/atoms/BrandLogo';
import { FacebookBrandIcon, InstagramBrandIcon } from '@/shared/ui/atoms/BrandIcons';
import { panelPath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';

/** Muestras en vivo de átomos de marca, enlaces, contenido de terceros y tabla: los componentes reales. */
export const DesignSystemAtomSamples: React.FC = () => {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('designSystem.samples.atoms.title')}</CardTitle>
        <CardDescription>{t('designSystem.samples.atoms.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.atoms.brandLogo')}</h4>
          <div className="flex flex-wrap items-center gap-6">
            <BrandLogo variant="full" className="h-8 w-auto" alt={t('designSystem.samples.atoms.brandLogoAlt')} />
            <BrandLogo variant="mark" className="h-8 w-8" alt={t('designSystem.samples.atoms.brandMarkAlt')} />
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.atoms.brandIcons')}</h4>
          <div className="flex items-center gap-4">
            <InstagramBrandIcon className="h-6 w-6" aria-hidden="true" />
            <FacebookBrandIcon className="h-6 w-6" aria-hidden="true" />
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.atoms.linkButton')}</h4>
          <div className="flex flex-wrap items-center gap-3">
            <LinkButton to={panelPath.help()} variant="primary">{t('designSystem.samples.atoms.linkPrimary')}</LinkButton>
            <LinkButton to={panelPath.help()} variant="outline">{t('designSystem.samples.atoms.linkOutline')}</LinkButton>
            <LinkButton to={panelPath.help()} variant="ghost">{t('designSystem.samples.atoms.linkGhost')}</LinkButton>
          </div>
        </div>

        <div className="space-y-2">
          <div>
            <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.atoms.safeHtml')}</h4>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.samples.atoms.safeHtmlDescription')}</p>
          </div>
          <SafeHtml html={t('designSystem.samples.atoms.safeHtmlSample')} className="text-sm text-[var(--color-text)]" />
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.atoms.table')}</h4>
          <Table density="compact">
            <caption className="sr-only">{t('designSystem.samples.atoms.tableCaption')}</caption>
            <TableHeader>
              <TableRow>
                <TableHead>{t('designSystem.samples.atoms.tableName')}</TableHead>
                <TableHead>{t('designSystem.samples.atoms.tableChannel')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-semibold">{t('designSystem.samples.atoms.tableRowOneName')}</TableCell>
                <TableCell>{t('designSystem.samples.atoms.tableRowOneChannel')}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-semibold">{t('designSystem.samples.atoms.tableRowTwoName')}</TableCell>
                <TableCell>{t('designSystem.samples.atoms.tableRowTwoChannel')}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
};
