import { createContext, useContext, useState, useCallback, useEffect } from "react"
import { translations } from "../utils/translations"

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    return localStorage.getItem("dhanadai_lang") || "mr"
  })

  const setLanguage = useCallback((lang) => {
    setLanguageState(lang)
    localStorage.setItem("dhanadai_lang", lang)
  }, [])

  const t = useCallback(
    (key) => {
      return translations[language]?.[key] || translations["en"]?.[key] || key
    },
    [language]
  )

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider")
  }
  return context
}
