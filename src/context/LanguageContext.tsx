import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  CATEGORY_LABELS_HI,
  LANGUAGE_REGISTRY,
  TRANSLATIONS,
  type SupportedLanguageCode,
  type TranslationDictionary,
} from '../i18n/translations';

const STORAGE_KEY = 'civictrack_india_lang';

interface LanguageContextValue {
  language: SupportedLanguageCode;
  setLanguage: (lang: SupportedLanguageCode) => void;
  t: TranslationDictionary;
  translateCategoryName: (categoryId: string, fallbackName: string) => string;
  translateCategoryDescription: (categoryId: string, fallbackDesc: string) => string;
  availableLanguages: typeof LANGUAGE_REGISTRY;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

function getInitialLanguage(): SupportedLanguageCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'hi' || saved === 'en') return saved;
  } catch {
    // Ignore storage restriction
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguageCode>(getInitialLanguage);

  const setLanguage = (lang: SupportedLanguageCode) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage restriction
    }
  };

  useEffect(() => {
    document.documentElement.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
  }, [language]);

  const t = TRANSLATIONS[language] ?? TRANSLATIONS.en;

  const translateCategoryName = (categoryId: string, fallbackName: string) => {
    if (language === 'hi' && CATEGORY_LABELS_HI[categoryId]) {
      return CATEGORY_LABELS_HI[categoryId].name;
    }
    return fallbackName;
  };

  const translateCategoryDescription = (categoryId: string, fallbackDesc: string) => {
    if (language === 'hi' && CATEGORY_LABELS_HI[categoryId]) {
      return CATEGORY_LABELS_HI[categoryId].description;
    }
    return fallbackDesc;
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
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
