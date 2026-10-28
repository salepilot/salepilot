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

declare global {
  interface Window {
    SpeechRecognition?: ISpeechRecognitionConstructor;
    webkitSpeechRecognition?: ISpeechRecognitionConstructor;
  }
}

export const VoiceInputButton = ({ onResult }: { onResult: (text: string) => void }) => {
  const startDictation = () => {
    // Using SpeechRecognition for transcription as MediaRecorder captures raw audio data only.
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('La función de dictado no es compatible con este navegador.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'es-ES';
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const firstResult = event.results[0];
      const transcript = firstResult?.[0]?.transcript;
      if (transcript) {
        onResult(transcript);
      }
    };
    recognition.start();
  };

  return (
    <button
      type="button"
      onClick={startDictation}
      className="p-2 text-[var(--color-text-muted)] hover:text-indigo-600 rounded-lg hover:bg-[var(--color-surface-subtle)] transition-colors"
      title="Dictar mensaje por voz"
    >
      <Mic size={20} />
    </button>
  );
};
