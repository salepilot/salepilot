import { Sparkles } from 'lucide-react';

export const AISummaryButton = ({ onSummarize }: { onSummarize: () => void }) => {
  return (
    <button 
      onClick={onSummarize}
      className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-primary text-xs font-semibold rounded-full hover:bg-indigo-100 transition-colors"
      title="Generar resumen de IA"
    >
      <Sparkles size={14} />
      Resumir chat
    </button>
  );
};
