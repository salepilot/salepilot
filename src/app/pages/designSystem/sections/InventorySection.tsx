import React from 'react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TextLink,
} from '@/shared/ui';
import { panelPath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';
import { DS_COMPONENTS, DS_STATUS_UNUSED, getComponentSection } from '../../designSystemShowcase.constants';

export const InventorySection: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="space-y-8 pt-2">
      <Card>
        <CardHeader>
          <CardTitle>{t('designSystem.inventory.title')}</CardTitle>
          <CardDescription>{t('designSystem.inventory.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table bare density="compact">
            <caption className="sr-only">{t('designSystem.inventory.caption')}</caption>
            <TableHeader>
              <TableRow>
                <TableHead>{t('designSystem.inventory.component')}</TableHead>
                <TableHead>{t('designSystem.inventory.layer')}</TableHead>
                <TableHead>{t('designSystem.inventory.section')}</TableHead>
                <TableHead>{t('designSystem.inventory.where')}</TableHead>
                <TableHead>{t('designSystem.inventory.status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {DS_COMPONENTS.map((component) => {
                const unused = component.status === DS_STATUS_UNUSED;
                return (
                  <TableRow key={component.name}>
                    <TableCell className="font-semibold">{component.name}</TableCell>
                    <TableCell>{component.layer}</TableCell>
                    <TableCell>
                      <TextLink to={`${panelPath.designSystem()}?section=${getComponentSection(component.name)}`}>
                        {t(`designSystem.sections.${getComponentSection(component.name)}.label`)}
                      </TextLink>
                    </TableCell>
                    <TableCell>{component.usedIn}</TableCell>
                    <TableCell>
                      <Badge variant={unused ? 'warning' : 'success'}>
                        {unused ? t('designSystem.inventory.unused') : t('designSystem.inventory.inUse')}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
