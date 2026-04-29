import { useOffline } from "../../context/OfflineContext"
import { useLanguage } from "../../context/LanguageContext"
import { WifiOff } from "lucide-react"

export default function OfflineBanner() {
  const { isOnline, pendingSync } = useOffline()
  const { t } = useLanguage()

  if (isOnline) return null

  return (
    <div
      style={{
        background: "#f59e0b",
        color: "white",
        padding: "0.375rem 1rem",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.5rem",
        fontSize: "0.8125rem",
        fontWeight: 600,
      }}
    >
      <WifiOff size={16} />
      {t("app.offline")}
      {pendingSync > 0 && ` — ${pendingSync} pending`}
    </div>
  )
}
