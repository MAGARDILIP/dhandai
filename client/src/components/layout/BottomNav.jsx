import { useLocation, useNavigate } from "react-router-dom"
import { Home, Users, PlusCircle, Package, Clock } from "lucide-react"
import { useLanguage } from "../../context/LanguageContext"

export default function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()
  const { t } = useLanguage()

  const tabs = [
    { path: "/", icon: Home, label: t("nav.home") },
    { path: "/customers", icon: Users, label: t("nav.customers") },
    { path: "/rentals/new", icon: PlusCircle, label: t("nav.newRental"), isCenter: true },
    { path: "/rentals/active", icon: Package, label: t("nav.active") },
    { path: "/history", icon: Clock, label: t("nav.history") },
  ]

  return (
    <nav
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        background: "var(--color-surface)",
        borderTop: "1px solid var(--color-border)",
        display: "flex",
        justifyContent: "space-around",
        alignItems: "center",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        zIndex: 50,
        height: "4rem",
      }}
    >
      {tabs.map((tab) => {
        const isActive = location.pathname === tab.path
        const Icon = tab.icon

        return (
          <button
            key={tab.path}
            onClick={() => navigate(tab.path)}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "0.125rem",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "0.375rem 0.75rem",
              color: isActive ? "var(--color-primary)" : "var(--color-text-muted)",
              transition: "color 0.2s",
              position: "relative",
            }}
          >
            <Icon
              size={tab.isCenter ? 28 : 22}
              strokeWidth={isActive ? 2.5 : 2}
            />
            <span
              style={{
                fontSize: "0.625rem",
                fontWeight: isActive ? 700 : 500,
              }}
            >
              {tab.label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
