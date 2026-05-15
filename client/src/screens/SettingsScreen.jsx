import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useLanguage } from "../context/LanguageContext"
import { useAuth } from "../context/AuthContext"
import { getSettings, updateSettings, addNewItem, toggleItem } from "../api/settingsApi"
import { changePin } from "../api/authApi"
import { Save, LogOut, Lock, Plus, Eye, EyeOff, Pencil, X, Check } from "lucide-react"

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

  // Add item form
  const [showAddItem, setShowAddItem] = useState(false)
  const [newItemName, setNewItemName] = useState("")
  const [newItemMr, setNewItemMr] = useState("")
  const [newItemHi, setNewItemHi] = useState("")
  const [newItemRate, setNewItemRate] = useState("")
  const [addingItem, setAddingItem] = useState(false)

  // Edit item
  const [editingItem, setEditingItem] = useState(null)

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
      setPinMsg("PIN changed!")
      setCurrentPin("")
      setNewPin("")
      setTimeout(() => setPinMsg(""), 3000)
    } catch (err) { setPinMsg(err.response?.data?.message || "Failed") }
  }

  const updateCatalogItem = (itemId, field, value) => {
    setSettings((s) => ({
      ...s,
      itemCatalog: s.itemCatalog.map((i) =>
        i.itemId === itemId ? { ...i, [field]: field === "rate" ? (parseInt(value) || 0) : value } : i
      ),
    }))
  }

  const handleAddItem = async () => {
    if (!newItemName.trim() || !newItemRate) return
    setAddingItem(true)
    try {
      const res = await addNewItem({
        nameEn: newItemName.trim(),
        nameMr: newItemMr.trim() || newItemName.trim(),
        nameHi: newItemHi.trim() || newItemName.trim(),
        rate: parseInt(newItemRate) || 0,
      })
      setSettings(res.data.data)
      setNewItemName("")
      setNewItemMr("")
      setNewItemHi("")
      setNewItemRate("")
      setShowAddItem(false)
      setToast("Item added!")
      setTimeout(() => setToast(""), 3000)
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to add item")
      setTimeout(() => setToast(""), 3000)
    }
    setAddingItem(false)
  }

  const handleToggleItem = async (itemId) => {
    try {
      const res = await toggleItem(itemId)
      setSettings(res.data.data)
    } catch (err) {
      setToast(err.response?.data?.message || "Failed")
      setTimeout(() => setToast(""), 3000)
    }
  }

  const handleLogout = () => { logout(); navigate("/login", { replace: true }) }

  if (loading) return <div className="spinner-center"><div className="spinner" /></div>

  const getDisplayName = (item) => {
    if (language === "mr" && item.nameMr) return item.nameMr
    if (language === "hi" && item.nameHi) return item.nameHi
    return item.nameEn
  }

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
          Reminders are sent via <strong>WhatsApp</strong> in Marathi, Hindi & English. Go to Dashboard to send reminders.
        </p>
      </Section>

      {/* Item Catalog */}
      <Section title={t("settings.editRates") || "Manage Items"}>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
          {settings?.itemCatalog?.map((item) => (
            <div key={item.itemId} style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              opacity: item.active === false ? 0.4 : 1,
              padding: "0.5rem 0",
              borderBottom: "1px solid var(--color-border)",
            }}>
              {editingItem === item.itemId ? (
                // Edit mode
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem", marginBottom: "0.5rem" }}>
                    <input className="input" placeholder="English name" value={item.nameEn}
                      onChange={(e) => updateCatalogItem(item.itemId, "nameEn", e.target.value)}
                      style={{ fontSize: "0.8125rem", padding: "0.375rem 0.5rem" }} />
                    <input className="input" placeholder="Marathi name" value={item.nameMr}
                      onChange={(e) => updateCatalogItem(item.itemId, "nameMr", e.target.value)}
                      style={{ fontSize: "0.8125rem", padding: "0.375rem 0.5rem" }} />
                    <input className="input" placeholder="Hindi name" value={item.nameHi}
                      onChange={(e) => updateCatalogItem(item.itemId, "nameHi", e.target.value)}
                      style={{ fontSize: "0.8125rem", padding: "0.375rem 0.5rem" }} />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                    <span style={{ fontSize: "0.8125rem" }}>Rs.</span>
                    <input className="input" inputMode="numeric" style={{ width: "5rem", textAlign: "right", fontSize: "0.8125rem", padding: "0.375rem 0.5rem" }}
                      value={item.rate} onChange={(e) => updateCatalogItem(item.itemId, "rate", e.target.value)} />
                    <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>/day</span>
                    <button className="btn btn-primary btn-sm" style={{ padding: "0.25rem 0.5rem", marginLeft: "auto" }}
                      onClick={() => setEditingItem(null)}><Check size={14} /></button>
                  </div>
                </div>
              ) : (
                // Display mode
                <>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "0.875rem", fontWeight: 600 }}>{getDisplayName(item)}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                      Rs.{item.rate}/day {item.active === false ? " (Hidden)" : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "0.25rem" }}>
                    <button className="btn-icon" onClick={() => setEditingItem(item.itemId)} title="Edit">
                      <Pencil size={14} />
                    </button>
                    <button className="btn-icon" onClick={() => handleToggleItem(item.itemId)}
                      title={item.active === false ? "Show" : "Hide"}>
                      {item.active === false ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        {/* Add New Item */}
        {showAddItem ? (
          <div style={{ marginTop: "0.75rem", padding: "0.75rem", background: "var(--color-surface)", borderRadius: "0.5rem", border: "1px dashed var(--color-primary)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
              <span style={{ fontSize: "0.875rem", fontWeight: 600 }}>New Item</span>
              <button className="btn-icon" onClick={() => setShowAddItem(false)}><X size={16} /></button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              <input className="input" placeholder="English Name (required)" value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)} style={{ fontSize: "0.8125rem" }} />
              <input className="input" placeholder="Marathi Name (optional)" value={newItemMr}
                onChange={(e) => setNewItemMr(e.target.value)} style={{ fontSize: "0.8125rem" }} />
              <input className="input" placeholder="Hindi Name (optional)" value={newItemHi}
                onChange={(e) => setNewItemHi(e.target.value)} style={{ fontSize: "0.8125rem" }} />
              <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                <span style={{ fontSize: "0.8125rem" }}>Rs.</span>
                <input className="input" inputMode="numeric" placeholder="Rate/day" value={newItemRate}
                  onChange={(e) => setNewItemRate(e.target.value.replace(/\D/g, ""))}
                  style={{ width: "5rem", fontSize: "0.8125rem" }} />
                <button className="btn btn-primary btn-sm" style={{ marginLeft: "auto" }}
                  onClick={handleAddItem} disabled={addingItem || !newItemName.trim() || !newItemRate}>
                  {addingItem ? "..." : "Add"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button className="btn btn-outline btn-sm" style={{ width: "100%", marginTop: "0.75rem" }}
            onClick={() => setShowAddItem(true)}>
            <Plus size={14} /> Add New Item
          </button>
        )}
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
