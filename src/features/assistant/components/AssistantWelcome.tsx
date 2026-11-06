import React from 'react';
import type { Cart, Product } from '@/shared/commerce';
import { Avatar, Badge, Chip, Icon, MoneyText, type IconName } from '@/shared/ui';
import { AvailabilityBadge, ProductImage } from '@/shared/ui/commerce/atoms';
import { useTranslation } from '@/shared/i18n';
import { availabilityStatusForProduct } from '../model/assistantProduct';
import type { AssistantProfile } from '../model/assistantProfile';
import { ASSISTANT_STARTER_KEY } from '../model/assistant.constants';

interface AssistantWelcomeProps {
  product: Product | null;
  cart: Cart | null;
  profile: AssistantProfile;
  disabled: boolean;
  onStarter: (key: string, text: string) => void;
}

interface Starter {
  key: string;
  icon: IconName;
  label: string;
  prompt: string;
}

/**
 * Apertura del asesor: identidad, contexto real de la página y respuestas sugeridas.
 * Nada se envía al servidor hasta que la persona pulsa una sugerencia o escribe.
 */
export const AssistantWelcome: React.FC<AssistantWelcomeProps> = ({
  product,
  cart,
  profile,
  disabled,
  onStarter,
}) => {
  const { t } = useTranslation();
  const cartLineCount = cart?.lines.reduce((total, line) => total + line.quantity, 0) ?? 0;

  const starters: Starter[] = product
    ? [
        {
          key: ASSISTANT_STARTER_KEY.productFit,
          icon: 'Sparkles',
          label: t('storefront.assistant.starterProductFit'),
          prompt: t('storefront.assistant.starterProductFit'),
        },
        {
          key: ASSISTANT_STARTER_KEY.productCompare,
          icon: 'Search',
          label: t('storefront.assistant.starterProductCompare'),
          prompt: t('storefront.assistant.starterProductCompare'),
        },
        {
          key: ASSISTANT_STARTER_KEY.productShipping,
          icon: 'Truck',
          label: t('storefront.assistant.starterProductShipping'),
          prompt: t('storefront.assistant.starterProductShipping'),
        },
        {
          key: ASSISTANT_STARTER_KEY.productOptions,
          icon: 'ShoppingBag',
          label: t('storefront.assistant.starterProductOptions'),
          prompt: t('storefront.assistant.starterProductOptions'),
        },
      ]
    : cartLineCount > 0
      ? [
          {
            key: ASSISTANT_STARTER_KEY.cartReview,
            icon: 'ShoppingBag',
            label: t('storefront.assistant.starterCartReview'),
            prompt: t('storefront.assistant.starterCartReview'),
          },
          {
            key: ASSISTANT_STARTER_KEY.cartShipping,
            icon: 'Truck',
            label: t('storefront.assistant.starterCartShipping'),
            prompt: t('storefront.assistant.starterCartShipping'),
          },
          {
            key: ASSISTANT_STARTER_KEY.cartHelp,
            icon: 'UserRound',
            label: t('storefront.assistant.starterCartHelp'),
            prompt: t('storefront.assistant.starterCartHelp'),
          },
        ]
      : [
          {
            key: ASSISTANT_STARTER_KEY.gift,
            icon: 'Sparkles',
            label: t('storefront.assistant.starterGift'),
            prompt: t('storefront.assistant.starterGift'),
          },
          {
            key: ASSISTANT_STARTER_KEY.new,
            icon: 'ShoppingBag',
            label: t('storefront.assistant.starterNew'),
            prompt: t('storefront.assistant.starterNew'),
          },
          {
            key: ASSISTANT_STARTER_KEY.compare,
            icon: 'Search',
            label: t('storefront.assistant.starterCompare'),
            prompt: t('storefront.assistant.starterCompare'),
          },
          {
            key: ASSISTANT_STARTER_KEY.shipping,
            icon: 'Truck',
            label: t('storefront.assistant.starterShipping'),
            prompt: t('storefront.assistant.starterShipping'),
          },
        ];

  return (
    <section className="space-y-4 py-1">
      <div className="flex items-start gap-3">
        {profile.avatarUrl ? (
          <Avatar src={profile.avatarUrl} alt={profile.avatarAlt} name={profile.name ?? ''} size="md" imageFit="contain" />
        ) : (
          <div
            className="w-9 h-9 shrink-0 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] flex items-center justify-center"
            aria-hidden="true"
          >
            <Icon name="Bot" size={18} />
          </div>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-[var(--color-text)]">
              {profile.name
                ? t('storefront.assistant.welcomeTitleNamed', { name: profile.name })
                : t('storefront.assistant.welcomeTitle')}
            </p>
            <Badge variant="info" size="sm">
              {t('storefront.assistant.aiBadge')}
            </Badge>
          </div>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">
            {profile.welcomeMessage?.trim() || t('storefront.assistant.welcomeBody')}
          </p>
        </div>
      </div>

      {product && (
        <div className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5">
          <ProductImage
            src={product.imageUrl ?? ''}
            alt={product.name}
            decorative
            aspectRatio="free"
            className="h-14 w-14 shrink-0 rounded-lg object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
              {t('storefront.assistant.contextProduct')}
            </p>
            <p className="text-sm font-semibold text-[var(--color-text)] truncate" title={product.name}>
              {product.name}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <MoneyText amount={product.price.amount} size="sm" className="font-bold" />
              <AvailabilityBadge
                status={availabilityStatusForProduct(product)}
                quantity={product.stock}
                showDot={false}
                className="text-[10px]"
              />
            </div>
          </div>
        </div>
      )}

      {!product && cartLineCount > 0 && cart && (
        <div className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5">
          <div
            className="w-9 h-9 shrink-0 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] flex items-center justify-center"
            aria-hidden="true"
          >
            <Icon name="ShoppingBag" size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[var(--color-text)]">
              {t(
                cartLineCount === 1
                  ? 'storefront.assistant.contextCartOne'
                  : 'storefront.assistant.contextCartMany',
                { count: cartLineCount },
              )}
            </p>
            <MoneyText amount={cart.totalCop} size="sm" className="text-[var(--color-text-muted)]" />
          </div>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
          {t('storefront.assistant.startLabel')}
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('storefront.assistant.startLabel')}>
          {starters.map((starter) => (
            <Chip
              key={starter.key}
              shape="pill"
              icon={starter.icon}
              disabled={disabled}
              onClick={() => onStarter(starter.key, starter.prompt)}
            >
              {starter.label}
            </Chip>
          ))}
        </div>
      </div>
    </section>
  );
};
