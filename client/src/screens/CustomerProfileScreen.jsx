import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useLanguage } from "../context/LanguageContext"
import { getCustomerById, updateCustomer, deleteCustomer } from "../api/customerApi"
import { formatItems, formatINR } from "../utils/items"
import { getSettings } from "../api/settingsApi"
import { ArrowLeft, Phone, Edit2, Trash2, X, Check } from "lucide-react"

export default function CustomerProfileScreen() {
  const { id } = useParams()
  const { t, language } = useLanguage()
  const navigate = useNavigate()
  const [customer, setCustomer] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState("")
  const [editPhone, setEditPhone] = useState("")
  const [showDelete, setShowDelete] = useState(false)
  const [deleteError, setDeleteError] = useState("")
  const [updateError, setUpdateError] = useState("")
  const [tab, setTab] = useState("active")
  const [catalog, setCatalog] = useState([])

  useEffect(() => {
    fetchCustomer()
    getSettings().then((res) => {
      if (res.data.data.itemCatalog) setCatalog(res.data.data.itemCatalog)
    }).catch(() => {})
  }, [id])

  const fetchCustomer = async () => {
    try {
      const res = await getCustomerById(id)
      setCustomer(res.data.data)
      setEditName(res.data.data.name)
      setEditPhone(res.data.data.phone)
    } catch (err) {
      console.error(err)
    }
    setLoading(false)
  }

  const handleUpdate = async () => {
    try {
      setUpdateError("")
      await updateCustomer(id, { name: editName, phone: editPhone })
      setEditing(false)
      fetchCustomer()
    } catch (err) {
      const msg = err.response?.data?.message || "Update failed"
      if (msg.toLowerCase().includes("phone number already exists") || msg.toLowerCase().includes("duplicate")) {
        setUpdateError(t("error.duplicatePhone") || msg)
      } else {
        setUpdateError(msg)
      }
    }
  }

  const handleDelete = async () => {
    try {
      setDeleteError("")
      await deleteCustomer(id)
      navigate("/customers", { replace: true })
    } catch (err) {
      setDeleteError(err.response?.data?.message || "Cannot delete")
      setShowDelete(false)
    }
  }

  const fmt = formatINR

  if (loading) return <div className="spinner-center"><div className="spinner" /></div>
  if (!customer) return <div className="page-container"><p>Customer not found</p></div>

  const activeRentals = customer.rentals?.filter((r) => r.status === "active") || []
  const historyRentals = customer.rentals?.filter((r) => r.status === "returned") || []

  return (
    <div className="page-container animate-fade-in">
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <button className="btn-icon" onClick={() => navigate(-1)}><ArrowLeft size={22} /></button>
        {editing ? (
          <div style={{ flex: 1 }}>
            <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} style={{ marginBottom: "0.5rem" }} />
            <input className="input" inputMode="numeric" value={editPhone} onChange={(e) => setEditPhone(e.target.value.replace(/\D/g, ""))} maxLength={10} />
          </div>
        ) : (
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700 }}>{customer.name}</h2>
            <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
              <Phone size={14} /> {customer.phone}
            </div>
          </div>
        )}
        <div style={{ display: "flex", gap: "0.25rem" }}>
          {editing ? (
            <>
              <button className="btn-icon" onClick={() => setEditing(false)}><X size={20} /></button>
              <button className="btn-icon" onClick={handleUpdate} style={{ color: "var(--color-success)" }}><Check size={20} /></button>
            </>
          ) : (
            <>
              <button className="btn-icon" onClick={() => setEditing(true)}><Edit2 size={18} /></button>
              <a href={`tel:${customer.phone}`} className="btn-icon"><Phone size={18} /></a>
            </>
          )}
        </div>
      </div>
      {updateError && (
        <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "0.75rem" }}>{updateError}</p>
      )}

      {/* Summary */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem", marginBottom: "1.25rem" }}>
        {[
          { label: t("customer.totalBusiness"), value: fmt(customer.totalBusiness), color: "var(--color-text)" },
          { label: t("customer.totalPaid"), value: fmt(customer.totalPaid), color: "var(--color-success)" },
          { label: t("customer.totalRemaining"), value: fmt(customer.totalRemaining), color: "var(--color-danger)" },
        ].map((s) => (
          <div key={s.label} className="card" style={{ textAlign: "center", padding: "0.75rem 0.5rem" }}>
            <div style={{ fontSize: "1rem", fontWeight: 700, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)", marginTop: "0.125rem" }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        {["active", "history"].map((t2) => (
          <button
            key={t2}
            onClick={() => setTab(t2)}
            style={{
              flex: 1, padding: "0.5rem", borderRadius: "0.5rem", border: "none", cursor: "pointer",
              fontWeight: 600, fontSize: "0.875rem",
              background: tab === t2 ? "var(--color-primary)" : "var(--color-primary-50)",
              color: tab === t2 ? "white" : "var(--color-primary)",
            }}
          >
            {t2 === "active" ? `${t("nav.active")} (${activeRentals.length})` : `${t("nav.history")} (${historyRentals.length})`}
          </button>
        ))}
      </div>

      {/* Rental List */}
      {(tab === "active" ? activeRentals : historyRentals).length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "2rem", color: "var(--color-text-muted)" }}>
          {tab === "active" ? t("empty.activeRentals") : "No history yet"}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {(tab === "active" ? activeRentals : historyRentals).map((r) => (
            <div key={r._id} className="card" style={{ fontSize: "0.875rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.375rem" }}>
                <span style={{ fontWeight: 600 }}>{formatItems(r.items, language, catalog)}</span>
                <span className={`status-chip status-${r.status === "returned" ? "returned" : "active"}`}>{r.status}</span>
              </div>
              <div style={{ color: "var(--color-text-muted)", fontSize: "0.8125rem" }}>
                {new Date(r.startDate).toLocaleDateString("en-IN")} → {new Date(r.expectedReturnDate).toLocaleDateString("en-IN")}
              </div>
              <div style={{ marginTop: "0.375rem", fontWeight: 600 }}>
                {fmt(r.finalAmount || r.estimatedAmount)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete */}
      {deleteError && (
        <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginTop: "1rem", textAlign: "center" }}>{deleteError}</p>
      )}
      {(() => {
        const totalRentals = activeRentals.length + historyRentals.length
        const canDelete = totalRentals === 0
        let deleteReason = ""
        if (activeRentals.length > 0) {
          deleteReason = `${t("customer.deleteBlockedActive") || "Cannot delete"} — ${activeRentals.length} ${t("nav.active").toLowerCase()}`
        } else if (historyRentals.length > 0) {
          deleteReason = t("customer.deleteBlockedHistory") || `Cannot delete — customer has ${historyRentals.length} rental record(s)`
        }
        return (
          <>
            <button
              className="btn btn-outline"
              onClick={() => setShowDelete(true)}
              style={{ width: "100%", marginTop: "2rem", color: "var(--color-danger)", borderColor: "var(--color-danger)", opacity: canDelete ? 1 : 0.5 }}
              disabled={!canDelete}
            >
              <Trash2 size={16} /> {t("action.delete")}
            </button>
            {!canDelete && (
              <p style={{ textAlign: "center", fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.5rem" }}>
                {deleteReason}
              </p>
            )}
          </>
        )
      })()}

      {/* Delete Confirm */}
      {showDelete && (
        <div className="dialog-overlay" onClick={() => setShowDelete(false)}>
          <div className="dialog-content" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontWeight: 700, marginBottom: "0.75rem" }}>{t("action.confirm")}</h3>
            <p style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)", marginBottom: "1.25rem" }}>
              {t("customer.deleteConfirm") || "Delete"} {customer.name}?
            </p>
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowDelete(false)}>{t("action.cancel")}</button>
              <button className="btn btn-danger" style={{ flex: 1 }} onClick={handleDelete}>{t("action.delete")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
