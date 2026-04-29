import { useLanguage } from "../../context/LanguageContext"

export default function TopBar() {
  const { language, setLanguage, t } = useLanguage()

  const langs = [
    { code: "mr", label: "म" },
    { code: "hi", label: "हि" },
    { code: "en", label: "En" },
  ]

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        background: "var(--color-primary)",
        color: "white",
        padding: "0.75rem 1rem",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <h1 style={{ fontSize: "1.125rem", fontWeight: 700, margin: 0 }}>
        {t("app.name")}
      </h1>

      <div style={{ display: "flex", gap: "0.25rem" }}>
        {langs.map((l) => (
          <button
            key={l.code}
            onClick={() => setLanguage(l.code)}
            style={{
              padding: "0.25rem 0.625rem",
              borderRadius: "999px",
              border: "none",
              fontSize: "0.8125rem",
              fontWeight: 600,
              cursor: "pointer",
              background: language === l.code ? "white" : "rgba(255,255,255,0.2)",
              color: language === l.code ? "var(--color-primary)" : "white",
              transition: "all 0.2s",
            }}
          >
            {l.label}
          </button>
        ))}
      </div>
    </header>
  )
}
