import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useLanguage } from "../context/LanguageContext"
import { useAuth } from "../context/AuthContext"
import { getSettings, updateSettings } from "../api/settingsApi"
import { changePin } from "../api/authApi"
import { getItemName } from "../utils/items"
import { Save, LogOut, Lock } from "lucide-react"

export default function SettingsScreen() {
  const { t, language } = useLanguage()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState("")
  const [showPin, setShowPin] = useState(false)
  const [currentPin, setCurrentPin] = useState("")
  const [newPin, setNewPin] = useState("")
  const [pinMsg, setPinMsg] = useState("")

  useEffect(() => {
    getSettings().then((res) => setSettings(res.data.data)).catch(console.error).finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await updateSettings(settings)
      setSettings(res.data.data)
      setToast(t("success.settingsSaved"))
      setTimeout(() => setToast(""), 3000)
    } catch (err) { setToast(err.response?.data?.message || "Save failed") }
    setSaving(false)
  }

  const handleChangePin = async () => {
    try {
      await changePin(currentPin, newPin)
      setPinMsg("PIN changed ✅")
      setCurrentPin("")
      setNewPin("")
      setTimeout(() => setPinMsg(""), 3000)
    } catch (err) { setPinMsg(err.response?.data?.message || "Failed") }
  }

  const updateRate = (itemId, rate) => {
    setSettings((s) => ({
      ...s,
      itemRates: s.itemRates.map((ir) => ir.itemId === itemId ? { ...ir, rate: parseInt(rate) || 0 } : ir),
    }))
  }

  const handleLogout = () => { logout(); navigate("/login", { replace: true }) }

  if (loading) return <div className="spinner-center"><div className="spinner" /></div>

  return (
    <div className="page-container animate-fade-in">
      {toast && <div className="toast toast-success">{toast}</div>}
      <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "1.25rem" }}>{t("settings.title")}</h2>

      {/* General */}
      <Section title="General">
        <Field label={t("settings.businessName")}>
          <input className="input" value={settings?.businessName || ""} onChange={(e) => setSettings((s) => ({ ...s, businessName: e.target.value }))} />
        </Field>
        <Field label="Owner Phone">
          <input className="input" inputMode="numeric" value={settings?.ownerPhone || ""} onChange={(e) => setSettings((s) => ({ ...s, ownerPhone: e.target.value.replace(/\D/g, "") }))} maxLength={10} />
        </Field>
      </Section>

      {/* Reminders info */}
      <Section title="WhatsApp Reminders">
        <p style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)", lineHeight: 1.5 }}>
          📱 Reminders are sent via <strong>WhatsApp</strong>. Go to Dashboard → tap the WhatsApp button to send reminders to customers.
        </p>
        <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginTop: "0.5rem" }}>
          Messages are auto-generated in your selected language with item details and balance amounts.
        </p>
      </Section>

      {/* Rates */}
      <Section title={t("settings.editRates")}>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {settings?.itemRates?.map((ir) => (
            <div key={ir.itemId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "0.875rem", fontWeight: 500 }}>{getItemName(ir.itemId, language)}</span>
              <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>₹</span>
                <input className="input" inputMode="numeric" style={{ width: "5rem", textAlign: "right" }}
                  value={ir.rate} onChange={(e) => updateRate(ir.itemId, e.target.value)} />
                <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>/day</span>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Security */}
      <Section title="Security">
        <button className="btn btn-outline btn-sm" onClick={() => setShowPin(!showPin)} style={{ marginBottom: "0.75rem" }}>
          <Lock size={14} /> Change PIN
        </button>
        {showPin && (
          <div>
            <input className="input" type="password" inputMode="numeric" placeholder="Current PIN" value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ""))} maxLength={6} style={{ marginBottom: "0.5rem" }} />
            <input className="input" type="password" inputMode="numeric" placeholder="New PIN" value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))} maxLength={6} style={{ marginBottom: "0.5rem" }} />
            <button className="btn btn-primary btn-sm" onClick={handleChangePin} disabled={!currentPin || newPin.length < 4}>Save PIN</button>
            {pinMsg && <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)", marginTop: "0.375rem" }}>{pinMsg}</p>}
          </div>
        )}
      </Section>

      {/* Save + Logout */}
      <button className="btn btn-primary" style={{ width: "100%", marginBottom: "0.75rem" }} onClick={handleSave} disabled={saving}>
        <Save size={16} /> {saving ? "..." : t("action.save")}
      </button>
      <button className="btn btn-outline" style={{ width: "100%", color: "var(--color-danger)", borderColor: "var(--color-danger)" }} onClick={handleLogout}>
        <LogOut size={16} /> {t("settings.logout")}
      </button>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: "1.5rem" }}>
      <h3 style={{ fontSize: "0.9375rem", fontWeight: 700, marginBottom: "0.75rem", color: "var(--color-primary)" }}>{title}</h3>
      <div className="card">{children}</div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: "0.75rem" }}>
      <label className="label">{label}</label>
      {children}
    </div>
  )
}
