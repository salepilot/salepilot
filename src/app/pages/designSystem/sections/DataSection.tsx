import React, { useState } from 'react';
import {
  Avatar,
  Badge,
  CountBadge,
  Card,
  CardButton,
  ChatBubble,
  ChatComposer,
  ChatDaySeparator,
  ChatSurface,
  ChatTypingIndicator,
  Icon,
  ConfidenceBadge,
  IconTile,
  ListRowButton,
  MaskedValue,
  MoneyText,
  SafeHtml,
  SourceChip,
  SourcesFooter,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  UsageMeter,
} from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { DS_AVATAR_NAMES, DS_LAYERS, DS_SAMPLE_SOURCES } from '../../designSystemShowcase.constants';
import { DsBlock, DsSample } from '../DsBlock';

const SAMPLE_PHONE = '+573001234567';
const SAMPLE_AMOUNT = 1250000;
/** Monto con fracción: se muestra con dos decimales; el entero, sin ellos. */
const SAMPLE_AMOUNT_WITH_FRACTION = 28900.5;

/** Cómo se muestra información: tarjetas, insignias, cifras, tablas y datos sensibles. */
export const DataSection: React.FC = () => {
  const { t } = useTranslation();
  const [cardPressed, setCardPressed] = useState(false);
  const [rowActive, setRowActive] = useState(false);
  const [chatDraft, setChatDraft] = useState('');

  return (
    <div className="space-y-6">
      <DsBlock title={t('designSystem.atoms.cards.title')} description={t('designSystem.atoms.cards.description')} layers={[DS_LAYERS.atom]}>
        <div className={RESPONSIVE_GRID.form}>
          <Card>
            <p className="text-sm font-semibold text-[var(--color-text)]">{t('designSystem.atoms.cards.passiveTitle')}</p>
            <p className="text-xs text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.passiveHint')}</p>
          </Card>
          <CardButton pressed={cardPressed} onClick={() => setCardPressed((value) => !value)}>
            <span className="block text-sm font-semibold text-[var(--color-text)]">{t('designSystem.atoms.cards.buttonTitle')}</span>
            <span className="block text-xs text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.buttonHint')}</span>
          </CardButton>
        </div>
        <DsSample title={t('designSystem.atoms.cards.tiles')}>
          <div className="flex flex-wrap items-center gap-3">
            <IconTile name="Rocket" size="sm" />
            <IconTile name="Package" size="md" />
            <IconTile name="Store" size="lg" />
            <IconTile name="ShieldCheck" tone="neutral" />
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.labels')} description={t('designSystem.blocks.labelsDescription')} layers={[DS_LAYERS.atom]}>
        <DsSample title={t('designSystem.atoms.feedback.badges')}>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">{t('designSystem.atoms.feedback.badgePrimary')}</Badge>
            <Badge variant="success">{t('designSystem.atoms.feedback.badgeSuccess')}</Badge>
            <Badge variant="warning">{t('designSystem.atoms.feedback.badgeWarning')}</Badge>
            <Badge variant="danger">{t('designSystem.atoms.feedback.badgeDanger')}</Badge>
            <Badge variant="info">{t('designSystem.atoms.feedback.badgeInfo')}</Badge>
            <Badge variant="neutral">{t('designSystem.atoms.feedback.badgeNeutral')}</Badge>
          </div>
        </DsSample>
        <DsSample title={t('designSystem.atoms.feedback.countBadges')}>
          <div className="flex flex-wrap items-center gap-3">
            <CountBadge count={3} label={t('designSystem.atoms.feedback.countBadgeAria', { count: 3 })} />
            <CountBadge count={12} overflowLabel="9+" label={t('designSystem.atoms.feedback.countBadgeAria', { count: 12 })} />
            <CountBadge count={120} max={99} label={t('designSystem.atoms.feedback.countBadgeAria', { count: 120 })} />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.atoms.feedback.avatars')}>
          <div className="flex items-center gap-3">
            <Avatar name={DS_AVATAR_NAMES[0]} size="sm" />
            <Avatar name={DS_AVATAR_NAMES[1]} size="md" />
            <Avatar name={DS_AVATAR_NAMES[2]} size="lg" />
            <Avatar name={DS_AVATAR_NAMES[3]} size="xl" />
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.metrics')} description={t('designSystem.blocks.metricsDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.molecules.statCard')} description={t('designSystem.molecules.statCardDescription')}>
          <div className={RESPONSIVE_GRID.metrics}>
            <StatCard
              layout="showcase"
              tone="success"
              icon={<Icon name="TrendingUp" size={20} />}
              value={t('designSystem.molecules.statCardValue')}
              label={t('designSystem.molecules.statCardLabel')}
              description={t('designSystem.molecules.statCardDescription')}
            />
            <StatCard
              layout="inline"
              tone="primary"
              icon={<Icon name="Clock" size={20} />}
              value={t('designSystem.molecules.statCardInlineValue')}
              label={t('dashboard.metrics.avgResponseTime')}
              trend={{ value: t('designSystem.molecules.statCardTrendValue'), direction: 'down', sentiment: 'good', caption: t('dashboard.variation.vsPrevious') }}
            />
            <StatCard
              layout="centered"
              tone="warning"
              icon={<Icon name="Calculator" size={20} />}
              value={t('designSystem.molecules.statCardCenteredValue')}
              label={t('marketing.calcExtraOrdersLabel')}
            />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.molecules.usageMeter')} description={t('designSystem.molecules.usageMeterDescription')}>
          <div className="max-w-xs">
            <UsageMeter
              label={t('designSystem.molecules.usageMeterLabel')}
              used={125}
              limit={500}
              unit={t('designSystem.molecules.usageMeterUnit')}
              percentage={25}
              remaining={375}
              tone="ok"
            />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.samples.molecules.moneyText')} description={t('designSystem.samples.molecules.moneyTextDescription')}>
          <div className="flex flex-wrap items-baseline gap-6">
            <MoneyText amount={SAMPLE_AMOUNT} mode="exact" size="lg" />
            <MoneyText amount={SAMPLE_AMOUNT} mode="compact" size="lg" />
            <MoneyText amount={SAMPLE_AMOUNT_WITH_FRACTION} mode="exact" size="lg" />
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.tables')} description={t('designSystem.blocks.tablesDescription')} layers={[DS_LAYERS.atom, DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.samples.atoms.table')}>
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
        </DsSample>
        <DsSample title={t('designSystem.molecules.row')}>
          <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
            <ListRowButton active={rowActive} onClick={() => setRowActive((value) => !value)} className="p-3 text-sm">
              {t('designSystem.molecules.rowLabel')}
            </ListRowButton>
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.sensitive')} description={t('designSystem.blocks.sensitiveDescription')} layers={[DS_LAYERS.atom, DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.samples.molecules.maskedValue')} description={t('designSystem.samples.molecules.maskedValueDescription')}>
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <MaskedValue value={SAMPLE_PHONE} type="phone" label={t('designSystem.samples.molecules.maskedLabel')} copyable />
            <MaskedValue value={SAMPLE_PHONE} type="phone" revealable={false} />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.samples.atoms.safeHtml')} description={t('designSystem.samples.atoms.safeHtmlDescription')}>
          <SafeHtml html={t('designSystem.samples.atoms.safeHtmlSample')} className="text-sm text-[var(--color-text)]" />
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.sources')} description={t('designSystem.blocks.sourcesDescription')} layers={[DS_LAYERS.atom, DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.samples.molecules.sourceChip')} description={t('designSystem.samples.molecules.sourceChipDescription')}>
          <div className="flex flex-wrap items-center gap-2">
            {DS_SAMPLE_SOURCES.map((source) => (
              <SourceChip key={source.id} source={source} />
            ))}
            <ConfidenceBadge value={94} />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.samples.molecules.sourcesFooter')} description={t('designSystem.samples.molecules.sourcesFooterDescription')}>
          <div className="max-w-sm rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2">
            <p className="text-sm text-[var(--color-text)]">{t('designSystem.samples.molecules.sourcesAnswer')}</p>
            <SourcesFooter sources={DS_SAMPLE_SOURCES} confidence={94} />
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.chat')} description={t('designSystem.blocks.chatDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.molecules.chatThread')} description={t('designSystem.molecules.chatThreadDescription')}>
          <ChatSurface className="rounded-xl border border-[var(--color-border)] p-3">
            <ChatDaySeparator label={t('designSystem.molecules.chatDay')} />
            <ChatBubble side="incoming" author={t('designSystem.molecules.chatCustomer')} time="10:42">
              {t('designSystem.molecules.chatCustomerText')}
            </ChatBubble>
            <ChatBubble side="outgoing" tone="info" author={t('designSystem.molecules.chatBot')} time="10:42" status={<Icon name="CheckCheck" size={12} />}>
              {t('designSystem.molecules.chatBotText')}
            </ChatBubble>
            <ChatBubble side="outgoing" tone="brand" author={t('designSystem.molecules.chatAgent')} time="10:44" status={<Icon name="Check" size={12} />}>
              {t('designSystem.molecules.chatAgentText')}
            </ChatBubble>
            <ChatTypingIndicator label={t('designSystem.molecules.chatTyping')} />
          </ChatSurface>
        </DsSample>
        <DsSample title={t('designSystem.molecules.chatComposer')} description={t('designSystem.molecules.chatComposerDescription')}>
          <ChatComposer
            value={chatDraft}
            onValueChange={setChatDraft}
            onSubmit={(event) => {
              event.preventDefault();
              setChatDraft('');
            }}
            label={t('designSystem.molecules.chatComposerLabel')}
            sendLabel={t('common.send')}
            placeholder={t('designSystem.molecules.chatComposerPlaceholder')}
          />
        </DsSample>
      </DsBlock>
    </div>
  );
};
