import React from 'react';
import { ChatDaySeparator } from '@/shared/ui';
import { formatRelativeTime } from '@/shared/i18n';

interface DaySeparatorProps {
  date: Date;
}

export const DaySeparator: React.FC<DaySeparatorProps> = ({ date }) => <ChatDaySeparator label={formatRelativeTime(date)} />;
