import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { counterTone } from './bot.styles';

interface CharCounterProps {
  current: number;
  max: number;
  id?: string;
}

const NEAR_LIMIT_RATIO = 0.8;

export const CharCounter: React.FC<CharCounterProps> = ({ current, max, id }) => {
  const { t } = useTranslation();
  const isNearLimit = current >= max * NEAR_LIMIT_RATIO;
  const isExceeded = current > max;
  const tone = counterTone(isExceeded, isNearLimit);

  return (
    <div id={id} className={`text-xs font-mono text-right ${tone}`} aria-live={isNearLimit ? 'polite' : 'off'} aria-atomic="true">
      {t('botForm.counter', { current, max })}
    </div>
  );
};
