import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Lang, Localized } from './types';

interface LangValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Pick the text for the current language. Every string is given in both, so neither can be forgotten. */
  l: (en: string, es: string) => string;
  pick: (text: Localized) => string;
}
const LangContext = createContext<LangValue | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>('en');
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <LangContext.Provider value={{ lang, setLang, l: (en, es) => (lang === 'es' ? es : en), pick: (t) => t[lang] }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang(): LangValue {
  const value = useContext(LangContext);
  if (!value) throw new Error('LangProvider is missing');
  return value;
}
