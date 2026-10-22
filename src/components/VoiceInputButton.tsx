import { Mic } from 'lucide-react';

interface SpeechRecognitionEvent {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface ISpeechRecognition {
  lang: string;
  onresult: (event: SpeechRecognitionEvent) => void;
  start: () => void;
}

interface ISpeechRecognitionConstructor {
  new (): ISpeechRecognition;
}

export const VoiceInputButton = ({ onResult }: { onResult: (text: string) => void }) => {
  const startDictation = () => {
    // Using SpeechRecognition for transcription as MediaRecorder captures raw audio data only.
    const win = window as unknown as {
      SpeechRecognition?: ISpeechRecognitionConstructor;
      webkitSpeechRecognition?: ISpeechRecognitionConstructor;
    };
    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      alert("La función de dictado no es compatible con este navegador.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'es-ES';
    recognition.onresult = (event: SpeechRecognitionEvent) => {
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
