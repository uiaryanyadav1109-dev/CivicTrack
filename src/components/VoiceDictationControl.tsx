import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Mic, MicOff } from 'lucide-react';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function VoiceDictationControl({
  onAppendTranscript,
  disabled = false,
}: {
  onAppendTranscript: (spokenText: string) => void;
  disabled?: boolean;
}) {
  const [dictationLang, setDictationLang] = useState<'en-IN' | 'hi-IN'>('en-IN');
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const SpeechCtor = getSpeechRecognitionConstructor();
  const isSupported = Boolean(SpeechCtor);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error
    }
    setListening(false);
    setInterimText('');
  };

  const startListening = () => {
    if (!SpeechCtor || disabled) return;
    setErrorMsg('');
    try {
      const recognition = new SpeechCtor();
      recognition.lang = dictationLang;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const txt = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalChunk += txt + ' ';
          } else {
            interimChunk += txt + ' ';
          }
        }
        if (finalChunk.trim()) {
          onAppendTranscript(finalChunk.trim());
        }
        setInterimText(interimChunk.trim());
      };

      recognition.onerror = (ev) => {
        const code = ev.error ?? 'unknown';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setErrorMsg('Microphone permission was denied. Allow mic access or type directly.');
        } else if (code !== 'no-speech' && code !== 'aborted') {
          setErrorMsg(`Voice dictation stopped (${code}). You can type or edit freely.`);
        }
        setListening(false);
      };

      recognition.onend = () => {
        setListening(false);
        setInterimText('');
      };

      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      setErrorMsg('Unable to start browser voice dictation. Please type your description below.');
      setListening(false);
    }
  };

  if (!isSupported) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#64748B] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span>
          Voice dictation relies on the browser Web Speech API, which is not supported in this
          browser (works in desktop/Android Chrome or Edge). You can type in English or Hindi anytime.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-[var(--ct-border)] bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-900/70">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#111827] dark:text-slate-100">
            Voice Dictation (Browser Speech API)
          </span>
          <select
            value={dictationLang}
            disabled={listening || disabled}
            onChange={(e) => setDictationLang(e.target.value === 'hi-IN' ? 'hi-IN' : 'en-IN')}
            aria-label="Dictation language"
            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-[#111827] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="en-IN">English (India)</option>
            <option value="hi-IN">हिन्दी (India)</option>
          </select>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={listening ? stopListening : startListening}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
            listening
              ? 'bg-red-600 text-white hover:bg-red-700'
              : 'border border-[var(--color-selection-border)] bg-white text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:border-[var(--color-selection-border)] dark:bg-slate-950 dark:text-[var(--ct-accent)] dark:hover:bg-slate-800'
          }`}
        >
          {listening ? (
            <>
              <MicOff className="h-3.5 w-3.5" />
              <span>Stop Listening</span>
            </>
          ) : (
            <>
              <Mic className="h-3.5 w-3.5" />
              <span>Dictate Issue</span>
            </>
          )}
        </button>
      </div>

      {listening && (
        <p className="text-xs font-medium text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
          Listening in {dictationLang === 'hi-IN' ? 'Hindi (hi-IN)' : 'English (en-IN)'}...{' '}
          {interimText ? (
            <span className="italic text-[#64748B] dark:text-slate-400">“{interimText}”</span>
          ) : (
            'Speak clearly now.'
          )}
        </p>
      )}
      {errorMsg && <p className="text-xs text-amber-700 dark:text-amber-400">{errorMsg}</p>}
    </div>
  );
}
