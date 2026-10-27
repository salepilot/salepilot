export interface AssistantMessageViewModel {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  suggestedProducts?: Array<{ id: string; name: string; priceCop: number }>;
}

export function mapAssistantMessageDtoToViewModel(dto: any): AssistantMessageViewModel {
  return {
    id: dto.id || `msg_${Date.now()}`,
    sender: dto.sender || 'assistant',
    text: dto.text || dto.content || '',
    timestamp: new Date(dto.timestamp || Date.now()),
    suggestedProducts: dto.suggestedProducts,
  };
}
