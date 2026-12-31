"use client";
import { createContext, useContext, useState, useSyncExternalStore, ReactNode } from "react";

type Lang = "en" | "es";

interface LanguageCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
}

const LanguageContext = createContext<LanguageCtx>({ lang: "en", setLang: () => {} });

// Match server HTML until hydration, then restore the visitor's preference.
const subscribe = () => () => {};
function savedLanguage(): Lang {
  try {
    return localStorage.getItem("hl-lang") === "es" ? "es" : "en";
  } catch {
    return "en";
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const saved = useSyncExternalStore(subscribe, savedLanguage, (): Lang => "en");
  const [selected, setSelected] = useState<Lang | null>(null);
  const lang = selected ?? saved;

  const setLang = (l: Lang) => {
    setSelected(l);
    try {
      localStorage.setItem("hl-lang", l);
    } catch {
      // Keep the in-memory selection when storage is unavailable.
    }
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);
