import { useState, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { useLanguage } from "../context/LanguageContext"
import { getAllCustomers, searchCustomers, createCustomer } from "../api/customerApi"
import { formatINR } from "../utils/items"
import { Search, Plus, User, Phone, ChevronRight } from "lucide-react"

export default function CustomersScreen() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState("")
  const [showAdd, setShowAdd] = useState(false)

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true)
      const res = query.trim()
        ? await searchCustomers(query.trim())
        : await getAllCustomers()
      setCustomers(res.data.data)
    } catch (err) {
      console.error(err)
    }
    setLoading(false)
  }, [query])

  useEffect(() => {
    const timer = setTimeout(fetchCustomers, query ? 300 : 0)
    return () => clearTimeout(timer)
  }, [fetchCustomers, query])



  return (
    <div className="page-container animate-fade-in">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 700 }}>{t("customer.title")}</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
          <Plus size={16} /> {t("customer.addNew")}
        </button>
      </div>

      {/* Search */}
      <div style={{ position: "relative", marginBottom: "1rem" }}>
        <Search size={18} style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-muted)" }} />
        <input
          className="input"
          style={{ paddingLeft: "2.5rem" }}
          placeholder={t("customer.search")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {/* List */}
      {loading ? (
        <div className="spinner-center"><div className="spinner" /></div>
      ) : customers.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem 1rem" }}>
          <User size={40} color="var(--color-text-muted)" style={{ margin: "0 auto 0.75rem" }} />
          <p style={{ color: "var(--color-text-secondary)" }}>{t("empty.customers")}</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {customers.map((c) => (
            <div
              key={c._id}
              className="card"
              onClick={() => navigate(`/customers/${c._id}`)}
              style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "0.75rem" }}
            >
              <div style={{
                width: "2.75rem", height: "2.75rem", borderRadius: "0.75rem",
                background: "var(--color-primary-50)", display: "flex", alignItems: "center", justifyContent: "center",
                flexShrink: 0,
              }}>
                <User size={20} color="var(--color-primary)" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <span style={{ fontWeight: 600, fontSize: "0.9375rem" }}>{c.name}</span>
                  {c.activeRentals > 0 && (
                    <span className="badge badge-info">{c.activeRentals}</span>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", color: "var(--color-text-muted)", fontSize: "0.8125rem", marginTop: "0.125rem" }}>
                  <Phone size={12} />
                  <span>{c.phone}</span>
                </div>
                {c.totalRemaining > 0 && (
                  <span className="amount-remaining" style={{ fontSize: "0.8125rem" }}>
                    {formatINR(c.totalRemaining)} {t("customer.totalRemaining")}
                  </span>
                )}
              </div>
              <ChevronRight size={18} color="var(--color-text-muted)" />
            </div>
          ))}
        </div>
      )}

      {/* Add Customer Sheet */}
      {showAdd && (
        <AddCustomerSheet
          onClose={() => setShowAdd(false)}
          onAdded={() => { setShowAdd(false); fetchCustomers() }}
          t={t}
        />
      )}
    </div>
  )
}

function AddCustomerSheet({ onClose, onAdded, t }) {
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSave = async () => {
    if (!name.trim()) return setError(t("error.required") + ": " + t("customer.name"))
    if (!/^\d{10}$/.test(phone)) return setError(t("error.invalidPhone") || "Phone must be 10 digits")
    setError("")
    setLoading(true)
    try {
      await createCustomer({ name: name.trim(), phone })
      onAdded()
    } catch (err) {
      const msg = err.response?.data?.message || "Failed"
      if (msg.toLowerCase().includes("phone number already exists") || msg.toLowerCase().includes("duplicate")) {
        setError(t("error.duplicatePhone") || msg)
      } else {
        setError(msg)
      }
    }
    setLoading(false)
  }

  return (
    <>
      <div className="sheet-overlay" onClick={onClose} />
      <div className="sheet-content">
        <div className="sheet-handle" />
        <h3 style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "1.25rem" }}>
          {t("customer.addNew")}
        </h3>
        <div style={{ marginBottom: "1rem" }}>
          <label className="label">{t("customer.name")}</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </div>
        <div style={{ marginBottom: "1rem" }}>
          <label className="label">{t("customer.phone")}</label>
          <input className="input" inputMode="numeric" pattern="[0-9]*" maxLength={10}
            value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
            placeholder="9876543210"
          />
        </div>
        {error && <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "0.75rem" }}>{error}</p>}
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>{t("action.cancel")}</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSave} disabled={loading}>
            {loading ? "..." : t("action.save")}
          </button>
        </div>
      </div>
    </>
  )
}
