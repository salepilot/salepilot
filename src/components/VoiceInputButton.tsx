import { Mic } from 'lucide-react';

export const VoiceInputButton = ({ onResult }: { onResult: (text: string) => void }) => {
  const startDictation = () => {
    // Using SpeechRecognition for transcription as MediaRecorder captures raw audio data only.
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      alert("La función de dictado no es compatible con este navegador.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'es-ES';
    recognition.onresult = (event: any) => {
      onResult(event.results[0][0].transcript);
    };
    recognition.start();
  };

  return (
    <button 
      onClick={startDictation} 
      className="p-2 text-primary hover:bg-indigo-50 rounded-lg transition-colors"
      title="Dictar respuesta"
    >
      <Mic size={20} />
    </button>
  );
};
