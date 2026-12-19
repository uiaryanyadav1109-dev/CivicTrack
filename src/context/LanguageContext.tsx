import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  CATEGORY_LABELS_BN,
  CATEGORY_LABELS_HI,
  LANGUAGE_REGISTRY,
  TRANSLATIONS,
  type SupportedLanguageCode,
  type TranslationDictionary,
} from '../i18n/translations';

const STORAGE_KEY = 'civictrack_india_lang';
const SIMPLE_LANG_KEY = 'civictrack_simple_language';

interface LanguageContextValue {
  language: SupportedLanguageCode;
  setLanguage: (lang: SupportedLanguageCode) => void;
  simpleLanguage: boolean;
  setSimpleLanguage: (enabled: boolean) => void;
  speakText: (text: string) => boolean;
  stopSpeaking: () => void;
  t: TranslationDictionary;
  translateCategoryName: (categoryId: string, fallbackName: string) => string;
  translateCategoryDescription: (categoryId: string, fallbackDesc: string) => string;
  availableLanguages: typeof LANGUAGE_REGISTRY;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

function getInitialLanguage(): SupportedLanguageCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'hi' || saved === 'en' || saved === 'bn') return saved;
  } catch {
    // Ignore storage restriction
  }
  return 'en';
}

function getInitialSimpleLanguage(): boolean {
  try {
    return window.localStorage.getItem(SIMPLE_LANG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguageCode>(getInitialLanguage);
  const [simpleLanguage, setSimpleLanguageState] = useState<boolean>(getInitialSimpleLanguage);

  const setLanguage = (lang: SupportedLanguageCode) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage restriction
    }
  };

  const setSimpleLanguage = (enabled: boolean) => {
    setSimpleLanguageState(enabled);
    try {
      window.localStorage.setItem(SIMPLE_LANG_KEY, String(enabled));
    } catch {
      // Ignore storage restriction
    }
  };

  useEffect(() => {
    document.documentElement.lang =
      language === 'hi' ? 'hi-IN' : language === 'bn' ? 'bn-IN' : 'en-IN';
  }, [language]);

  const speakText = (text: string): boolean => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
      return false;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.trim());
      utterance.lang = language === 'hi' ? 'hi-IN' : language === 'bn' ? 'bn-IN' : 'en-IN';
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      return false;
    }
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const t = TRANSLATIONS[language] ?? TRANSLATIONS.en;

  const translateCategoryName = (categoryId: string, fallbackName: string) => {
    if (language === 'hi' && CATEGORY_LABELS_HI[categoryId]) {
      return CATEGORY_LABELS_HI[categoryId].name;
    }
    if (language === 'bn' && CATEGORY_LABELS_BN[categoryId]) {
      return CATEGORY_LABELS_BN[categoryId].name;
    }
    return fallbackName;
  };

  const translateCategoryDescription = (categoryId: string, fallbackDesc: string) => {
    if (language === 'hi' && CATEGORY_LABELS_HI[categoryId]) {
      return CATEGORY_LABELS_HI[categoryId].description;
    }
    if (language === 'bn' && CATEGORY_LABELS_BN[categoryId]) {
      return CATEGORY_LABELS_BN[categoryId].description;
    }
    return fallbackDesc;
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        simpleLanguage,
        setSimpleLanguage,
        speakText,
        stopSpeaking,
        t,
        translateCategoryName,
        translateCategoryDescription,
        availableLanguages: LANGUAGE_REGISTRY,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
