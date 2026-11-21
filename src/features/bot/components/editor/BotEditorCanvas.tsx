import React from 'react';
import type { BotConfigFormValues } from '../../model/validation';
import type { BotFieldKey } from '../../model/botFields.constants';
import type { useSimulatorChat } from '../../model/useSimulatorChat';
import { BotSimulator, type SimulatorChatSlots } from '../BotSimulator';
import { BotTestControls } from '../BotTestControls';

interface BotEditorCanvasProps {
  values: BotConfigFormValues;
  chat: ReturnType<typeof useSimulatorChat>;
  chatSlots: SimulatorChatSlots;
  onEditField: (field: BotFieldKey) => void;
}

/**
 * Lienzo de prueba: el chat y, a su izquierda desde 2xl, los casos y condiciones. Por debajo de 2xl los casos van
 * dentro del propio chat.
 */
export const BotEditorCanvas: React.FC<BotEditorCanvasProps> = ({ values, chat, chatSlots, onEditField }) => (
  <div className="flex h-full min-h-0 gap-4">
    <aside className="scroll-thin hidden min-h-0 w-72 shrink-0 overflow-y-auto 2xl:block">
      <BotTestControls config={values} chat={chat} />
    </aside>
    <div className="min-h-0 min-w-0 flex-1">
      <BotSimulator variant="screen" config={values} chat={chat} slots={chatSlots} onEditField={onEditField} />
    </div>
  </div>
);
