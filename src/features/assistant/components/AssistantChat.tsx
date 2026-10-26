import React, { useState, useEffect, useRef } from 'react';
import { useAssistantContext } from '../model/AssistantContext';
import { useAssistantMessages } from '../api/useAssistant';
import { Button, Input } from '@/shared/ui/atoms';
import { getBaseUrl, getAccessToken } from '@/shared/api/client';

export const AssistantChat = () => {
  const { close } = useAssistantContext();
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState<string | null>(
    sessionStorage.getItem('conv_id')
  );
  
  const sendMessageMutation = useAssistantMessages(conversationId);

  useEffect(() => {
    if (conversationId) {
      sessionStorage.setItem('conv_id', conversationId);
      // Initialize SSE listener here
    }
  }, [conversationId]);

  const handleSend = async () => {
    if (!input.trim()) return;
    
    const token = getAccessToken();
    const response = await fetch(`${getBaseUrl()}/store/assistant/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
      },
      body: JSON.stringify({
        conversationId,
        text: input,
      }),
    });

    if (!response.body) return;

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      // Process SSE chunks
    }
    
    setInput('');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`p-2 rounded ${m.author === 'bot' ? 'bg-blue-100' : 'bg-gray-100'}`}>
            {m.content}
          </div>
        ))}
      </div>
      <div className="p-4 border-t flex gap-2">
        <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Escribe un mensaje..." />
        <Button onClick={handleSend} disabled={sendMessageMutation.isPending}>Enviar</Button>
      </div>
    </div>
  );
};
