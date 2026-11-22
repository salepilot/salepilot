import { t } from '@/shared/i18n';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui';
import type { AuditEntry } from '../api/auditSchema';
import { AuditAction, AuditActor, AuditDate, AuditDetail, AuditResource } from './AuditEntryParts';

/** Tabla compacta (desde `xl`). Solo lectura: el orden es el cronológico inverso del servidor, sin cabeceras ordenables. */
export const AuditTable = ({ entries }: { entries: readonly AuditEntry[] }) => (
  <Table aria-label={t('audit.tableLabel')} density="compact" className="table-fixed">
    <colgroup>
      <col className="w-[14%]" />
      <col className="w-[16%]" />
      <col className="w-[16%]" />
      <col className="w-[16%]" />
      <col className="w-[38%]" />
    </colgroup>
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        <TableHead>{t('audit.columns.at')}</TableHead>
        <TableHead>{t('audit.columns.actor')}</TableHead>
        <TableHead>{t('audit.columns.action')}</TableHead>
        <TableHead>{t('audit.columns.resource')}</TableHead>
        <TableHead>{t('audit.columns.detail')}</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {entries.map((entry) => (
        <TableRow key={entry.id}>
          <TableCell className="align-top text-xs">
            <AuditDate entry={entry} />
          </TableCell>
          <TableCell className="min-w-0 align-top">
            <AuditActor entry={entry} />
          </TableCell>
          <TableCell className="min-w-0 align-top">
            <AuditAction entry={entry} />
          </TableCell>
          <TableCell className="min-w-0 align-top">
            <AuditResource entry={entry} />
          </TableCell>
          <TableCell className="min-w-0 align-top">
            <AuditDetail entry={entry} />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);
