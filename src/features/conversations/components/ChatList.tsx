import React from 'react';
import { Search, Filter, MessageSquare } from 'lucide-react';
import { Button, Badge } from '@/shared/ui';

export type Message = {
  sender: 'client' | 'bot' | 'agent';
  text: string;
  timestamp: string;
  status?: 'sent' | 'delivered' | 'read';
};

export type Conversation = {
  id: string;
  name: string;
  phone: string;
  channel: 'WhatsApp' | 'Instagram' | 'Web';
  lastMessage: string;
  time: string;
  status: 'new' | 'read' | 'urgent';
  stage: 'Contacto' | 'Interesado' | 'Negociación' | 'Cerrado';
  messages: Message[];
};

interface ChatListProps {
  conversations: Conversation[];
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  stageFilter: string;
  onStageFilterChange: (val: string) => void;
  onNewLeadClick: () => void;
  getStageVariant: (stage: string) => 'success' | 'warning' | 'info';
}

export const ChatList: React.FC<ChatListProps> = ({
  conversations,
  activeChatId,
  onSelectChat,
  searchTerm,
  onSearchChange,
  stageFilter,
  onStageFilterChange,
  onNewLeadClick,
  getStageVariant,
}) => {
  const filteredConversations = conversations.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || c.lastMessage.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStage = stageFilter === 'todos' || c.stage === stageFilter;
    return matchesSearch && matchesStage;
  });

  return (
    <div className="w-full lg:w-96 border-r border-gray-100 flex flex-col bg-white">
      {/* Header & Search */}
      <div className="p-4 border-b border-gray-100 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold">
              <MessageSquare size={20} />
            </div>
            <div>
              <h1 className="font-bold text-gray-900 text-base">Conversaciones</h1>
              <p className="text-xs text-gray-500">Bandeja omnicanal activa</p>
            </div>
          </div>
          <Button size="sm" onClick={onNewLeadClick}>
            + Nuevo Lead
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
          <input 
            type="text"
            aria-label="Buscar conversaciones"
            placeholder="Buscar por cliente o mensaje..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-gray-200 focus:outline-hidden focus:ring-2 focus:ring-primary/20 bg-gray-50"
          />
        </div>

        {/* Stage Filter */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs">
          <Filter size={14} className="text-gray-400 shrink-0 mr-1" />
          {['todos', 'Contacto', 'Interesado', 'Negociación', 'Cerrado'].map((stage) => (
            <button
              key={stage}
              onClick={() => onStageFilterChange(stage)}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${
                stageFilter === stage 
                  ? 'bg-primary text-white shadow-xs' 
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {stage.charAt(0).toUpperCase() + stage.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
        {filteredConversations.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-sm">
            No se encontraron conversaciones
          </div>
        ) : (
          filteredConversations.map((chat) => {
            const isActive = chat.id === activeChatId;
            return (
              <div
                key={chat.id}
                onClick={() => onSelectChat(chat.id)}
                className={`p-4 cursor-pointer transition-colors flex gap-3 relative ${
                  isActive ? 'bg-indigo-50/60 border-l-4 border-primary' : 'hover:bg-gray-50/80'
                }`}
              >
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-primary to-indigo-600 text-white font-bold flex items-center justify-center shrink-0 shadow-sm">
                  {chat.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold text-gray-900 text-sm truncate">{chat.name}</h3>
                    <span className="text-xs text-gray-400 shrink-0">{chat.time}</span>
                  </div>
                  <p className="text-xs text-gray-600 truncate mb-2">{chat.lastMessage}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                      {chat.channel}
                    </span>
                    <Badge variant={getStageVariant(chat.stage)}>
                      {chat.stage}
                    </Badge>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
