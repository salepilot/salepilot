import React, { useState } from 'react';
import { useBotConfig } from '../api/useBotConfig';
import { BotConfigForm } from '../components/BotConfigForm';
import { BotSimulator } from '../components/BotSimulator';
import { useAuth } from '@/features/auth';
import { Skeleton, ErrorState, Sheet, Button, Badge } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { Bot, Sparkles, MessageSquare, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const BotConfigDetail: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: config, isLoading, isError, error, refetch } = useBotConfig();
  const [isSimulatorOpenMobile, setIsSimulatorOpenMobile] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto pb-20 animate-pulse" aria-busy="true">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-64 rounded-xl" />
          <Skeleton className="h-8 w-28 rounded-xl" />
        </div>
        <Skeleton className="h-[500px] w-full rounded-2xl" />
      </div>
    );
  }

  if (isError || !config) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <ErrorState
          error={error}
          title={t('bot.loadError')}
          message={error?.message || t('bot.loadErrorDesc')}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const currentRole = user?.role || 'owner';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/bots')}
            className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] flex items-center gap-1 mb-1 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>{t('bot.backToBots')}</span>
          </button>
          <h1 className="text-2xl font-bold text-[var(--color-text)] flex items-center gap-2.5">
            <span>{t('bot.detailTitle')}</span>
            <Badge variant="info" className="capitalize text-xs">
              {config.tone}
            </Badge>
          </h1>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t('bot.detailSubtitle')}
          </p>
        </div>

        {/* Mobile button to launch Simulator Sheet */}
        <div className="lg:hidden">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsSimulatorOpenMobile(true)}
            className="w-full gap-2 border-indigo-200 text-indigo-700 bg-indigo-50/50"
          >
            <Sparkles size={16} />
            <span>{t('bot.openSimulator')}</span>
          </Button>
        </div>
      </div>

      {/* Main Grid: Form + Simulator side-by-side on lg screen */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <BotConfigForm
            initialConfig={config}
            userRole={currentRole}
          />
        </div>

        {/* Desktop Simulator panel */}
        <div className="hidden lg:block lg:col-span-5 sticky top-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
                <Bot size={18} className="text-indigo-600" />
                <span>{t('bot.isolatedSimulator')}</span>
              </h2>
              <span className="text-xs text-[var(--color-text-subtle)]">{t('bot.testRealTime')}</span>
            </div>

            <BotSimulator
              config={{
                botName: config.botName,
                tone: config.tone,
                language: config.language,
                welcomeMessage: config.welcomeMessage,
                shippingPolicy: config.shippingPolicy,
                returnPolicy: config.returnPolicy,
                outsideHoursMessage: config.outsideHoursMessage,
                businessHours: config.businessHours,
                autoHandoffEnabled: config.autoHandoffEnabled,
                maxUnansweredMessages: config.maxUnansweredMessages,
                handoffTriggers: config.handoffTriggers,
                handoffMessage: config.handoffMessage,
                quickReplies: config.quickReplies,
                whatsappTemplates: config.whatsappTemplates,
                forbiddenTopics: config.forbiddenTopics,
                maxDiscountPercentage: config.maxDiscountPercentage,
              }}
            />
          </div>
        </div>
      </div>

      {/* Mobile Simulator Sheet (Screen < 1024px) */}
      <Sheet
        isOpen={isSimulatorOpenMobile}
        onClose={() => setIsSimulatorOpenMobile(false)}
        title={t('bot.openSimulator')}
      >
        <div className="p-2">
          <BotSimulator
            config={{
              botName: config.botName,
              tone: config.tone,
              language: config.language,
              welcomeMessage: config.welcomeMessage,
              shippingPolicy: config.shippingPolicy,
              returnPolicy: config.returnPolicy,
              outsideHoursMessage: config.outsideHoursMessage,
                businessHours: config.businessHours,
              autoHandoffEnabled: config.autoHandoffEnabled,
              maxUnansweredMessages: config.maxUnansweredMessages,
              handoffTriggers: config.handoffTriggers,
              handoffMessage: config.handoffMessage,
              quickReplies: config.quickReplies,
              whatsappTemplates: config.whatsappTemplates,
              forbiddenTopics: config.forbiddenTopics,
              maxDiscountPercentage: config.maxDiscountPercentage,
            }}
            onClose={() => setIsSimulatorOpenMobile(false)}
          />
        </div>
      </Sheet>
    </div>
  );
};
