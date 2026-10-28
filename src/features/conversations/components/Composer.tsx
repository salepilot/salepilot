import React, { useState, useRef } from 'react';
import { Send, Smile, Paperclip, Zap } from 'lucide-react';
import { useTranslation, formatDuration } from '@/shared/i18n';
import { IconButton, Button } from '@/shared/ui';
import { QuickReplies } from './QuickReplies';

interface ComposerProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export const Composer: React.FC<ComposerProps> = ({
  onSend,
  disabled,
  placeholder,
}) => {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    if (text.trim() && !disabled) {
      onSend(text.trim());
      setText('');
      // Reset height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    
    // Auto-grow
    const target = e.target;
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 150)}px`;
  };

  const handleQuickReply = (reply: string) => {
    setText(reply);
    setShowQuickReplies(false);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  return (
    <div className="p-4 bg-[var(--color-surface)] border-t border-[var(--color-border)] flex flex-col gap-2 shadow-[0_-1px_3px_rgba(0,0,0,0.02)]">
      <div className="flex items-end gap-2 relative">
        <div className="flex flex-col gap-1 shrink-0 mb-1">
           <IconButton 
            icon={<Zap size={18} className={showQuickReplies ? 'text-primary' : 'text-[var(--color-text-subtle)]'} />} 
            variant="ghost" 
            onClick={() => setShowQuickReplies(!showQuickReplies)}
            className="hover:bg-primary/5 h-9 w-9"
            aria-label={t('conversations.quick_replies_title')}
          />
        </div>

        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={placeholder || t('conversations.composer_placeholder')}
            className="w-full px-4 py-2.5 text-sm rounded-2xl border border-[var(--color-border)] focus:outline-hidden focus:ring-2 focus:ring-primary/20 bg-[var(--color-surface-subtle)] resize-none min-h-[42px] max-h-[150px] transition-all scrollbar-thin"
          />
        </div>

        <div className="flex shrink-0 mb-1">
          <Button 
            onClick={handleSend} 
            disabled={!text.trim() || disabled}
            size="sm"
            className="rounded-xl h-9 w-9 sm:w-auto sm:px-4 flex items-center justify-center p-0"
          >
            <Send size={18} className="sm:mr-2" />
            <span className="hidden sm:inline">{t('common.send')}</span>
          </Button>
        </div>

        {showQuickReplies && (
          <div className="absolute bottom-full left-0 mb-2 w-full max-w-sm z-50">
            <QuickReplies onSelect={handleQuickReply} onClose={() => setShowQuickReplies(false)} />
          </div>
        )}
      </div>

      <div className="flex items-center gap-4 px-1 text-[10px] text-[var(--color-text-subtle)] font-medium">
        <span>{t('conversations.newline_hint')}</span>
        <div className="flex items-center gap-1.5 ml-auto">
          <IconButton icon={<Smile size={14} />} variant="ghost" className="h-6 w-6 p-0" />
          <IconButton icon={<Paperclip size={14} />} variant="ghost" className="h-6 w-6 p-0" />
        </div>
      </div>
    </div>
  );
};
