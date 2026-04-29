import { useState, useEffect } from "react"
import { useLanguage } from "../context/LanguageContext"
import { getAllRentals, extendRental, returnRental } from "../api/rentalApi"
import { addPayment } from "../api/rentalApi"
import { getWhatsAppUrl } from "../api/reminderApi"
import { formatItems, formatINR } from "../utils/items"
import { Phone, MessageCircle, Check, Calendar, CreditCard } from "lucide-react"

export default function ActiveRentalsScreen() {
  const { t, language } = useLanguage()
  const [rentals, setRentals] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState("all")
  const [sheet, setSheet] = useState(null) // {type, rental}

  useEffect(() => { fetchRentals() }, [])

  const fetchRentals = async () => {
    try {
      const res = await getAllRentals()
      setRentals(res.data.data)
    } catch (err) { console.error(err) }
    setLoading(false)
  }

  const fmt = formatINR
  const filters = [
    { key: "all", label: "All" },
    { key: "overdue", label: t("dashboard.overdue") },
    { key: "due_today", label: t("dashboard.dueToday") },
    { key: "due_tomorrow", label: t("dashboard.dueTomorrow") },
  ]

  const filtered = filter === "all" ? rentals : rentals.filter((r) => r.computedStatus === filter)

  if (loading) return <div className="spinner-center"><div className="spinner" /></div>

  return (
    <div className="page-container animate-fade-in">
      <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.75rem" }}>{t("nav.active")} ({rentals.length})</h2>

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: "0.375rem", marginBottom: "1rem", overflowX: "auto" }}>
        {filters.map((f) => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            style={{
              padding: "0.375rem 0.75rem", borderRadius: "999px", border: "none", cursor: "pointer",
              fontSize: "0.8125rem", fontWeight: 600, whiteSpace: "nowrap",
              background: filter === f.key ? "var(--color-primary)" : "var(--color-primary-50)",
              color: filter === f.key ? "white" : "var(--color-primary)",
            }}
          >{f.label}</button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem 1rem", color: "var(--color-text-muted)" }}>
          {t("empty.activeRentals")}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {filtered.map((r) => (
            <RentalCard key={r._id} rental={r} fmt={fmt} t={t} onAction={(type) => setSheet({ type, rental: r })} lang={language} />
          ))}
        </div>
      )}

      {/* Sheets */}
      {sheet?.type === "payment" && (
        <PaymentSheet rental={sheet.rental} fmt={fmt} t={t} onClose={() => setSheet(null)} onDone={() => { setSheet(null); fetchRentals() }} />
      )}
      {sheet?.type === "return" && (
        <ReturnSheet rental={sheet.rental} fmt={fmt} t={t} onClose={() => setSheet(null)} onDone={() => { setSheet(null); fetchRentals() }} />
      )}
      {sheet?.type === "extend" && (
        <ExtendSheet rental={sheet.rental} t={t} onClose={() => setSheet(null)} onDone={() => { setSheet(null); fetchRentals() }} />
      )}
    </div>
  )
}

function RentalCard({ rental, fmt, t, onAction, lang }) {
  const r = rental
  const cust = r.customerId || {}
  const statusMap = { overdue: "status-overdue", due_today: "status-due-today", due_tomorrow: "status-due-tomorrow", active: "status-active" }
  const statusLabel = r.computedStatus === "overdue" ? `${Math.abs(r.daysLeft)} ${t("rental.daysOverdue")}`
    : r.computedStatus === "due_today" ? t("rental.dueToday")
    : r.computedStatus === "due_tomorrow" ? t("dashboard.dueTomorrow")
    : `${r.daysLeft} ${t("rental.daysLeft")}`

  const handleWhatsApp = async () => {
    try {
      const res = await getWhatsAppUrl(r._id, lang)
      window.open(res.data.data.url, "_blank")
    } catch {
      window.open(`https://wa.me/91${cust.phone}`, "_blank")
    }
  }

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "0.5rem" }}>
        <div>
          <span style={{ fontWeight: 700, fontSize: "0.9375rem" }}>{cust.name}</span>
          <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>{cust.phone}</div>
        </div>
        <span className={`status-chip ${statusMap[r.computedStatus] || "status-active"}`}>{statusLabel}</span>
      </div>
      <div style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)", marginBottom: "0.375rem" }}>
        {formatItems(r.items, lang)}
      </div>
      <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "0.5rem" }}>
        {new Date(r.startDate).toLocaleDateString("en-IN")} → {new Date(r.expectedReturnDate).toLocaleDateString("en-IN")}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
        <span style={{ fontSize: "0.8125rem" }}>Est: {fmt(r.estimatedAmount)}</span>
        <span style={{ fontSize: "0.8125rem" }}>Paid: <span className="amount-paid">{fmt(r.totalPaid)}</span></span>
        <span className="amount-remaining" style={{ fontSize: "0.875rem" }}>{fmt(r.remaining)}</span>
      </div>
      <div style={{ display: "flex", gap: "0.375rem", flexWrap: "wrap" }}>
        <a href={`tel:${cust.phone}`} className="btn btn-outline btn-sm"><Phone size={14} /> {t("action.call")}</a>
        <button onClick={handleWhatsApp} className="btn btn-outline btn-sm"><MessageCircle size={14} /> WA</button>
        <button className="btn btn-outline btn-sm" onClick={() => onAction("payment")}><CreditCard size={14} /> ₹</button>
        <button className="btn btn-outline btn-sm" onClick={() => onAction("extend")}><Calendar size={14} /></button>
        <button className="btn btn-primary btn-sm" onClick={() => onAction("return")}><Check size={14} /> Return</button>
      </div>
    </div>
  )
}

function PaymentSheet({ rental, fmt, t, onClose, onDone }) {
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")
  const [loading, setLoading] = useState(false)
  const handleSave = async () => {
    if (!amount || parseInt(amount) <= 0) return
    setLoading(true)
    try {
      await addPayment(rental._id, { amount: parseInt(amount), note })
      onDone()
    } catch (err) { alert(err.response?.data?.message || "Failed") }
    setLoading(false)
  }
  return (
    <>
      <div className="sheet-overlay" onClick={onClose} />
      <div className="sheet-content">
        <div className="sheet-handle" />
        <h3 style={{ fontWeight: 700, marginBottom: "0.75rem" }}>{t("payment.addPayment")}</h3>
        <p style={{ fontSize: "0.875rem", marginBottom: "1rem" }}>{t("payment.remaining")}: <span className="amount-remaining">{fmt(rental.remaining)}</span></p>
        <input className="input" inputMode="numeric" placeholder={t("payment.amount")} value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} style={{ marginBottom: "0.75rem" }} autoFocus />
        <input className="input" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} style={{ marginBottom: "1rem" }} />
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>{t("action.cancel")}</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSave} disabled={loading}>{t("action.save")}</button>
        </div>
      </div>
    </>
  )
}

function ReturnSheet({ rental, fmt, t, onClose, onDone }) {
  const [date, setDate] = useState(new Date().toISOString().split("T")[0])
  const [loading, setLoading] = useState(false)
  const handleReturn = async () => {
    setLoading(true)
    try {
      await returnRental(rental._id, { actualReturnDate: date })
      onDone()
    } catch (err) { alert(err.response?.data?.message || "Failed") }
    setLoading(false)
  }
  return (
    <>
      <div className="sheet-overlay" onClick={onClose} />
      <div className="sheet-content">
        <div className="sheet-handle" />
        <h3 style={{ fontWeight: 700, marginBottom: "0.75rem" }}>Mark Returned</h3>
        <label className="label">Actual Return Date</label>
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ marginBottom: "1rem" }} />
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>{t("action.cancel")}</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleReturn} disabled={loading}><Check size={16} /> Return</button>
        </div>
      </div>
    </>
  )
}

function ExtendSheet({ rental, t, onClose, onDone }) {
  const [date, setDate] = useState("")
  const [loading, setLoading] = useState(false)
  const handleExtend = async () => {
    if (!date) return
    setLoading(true)
    try {
      await extendRental(rental._id, date)
      onDone()
    } catch (err) { alert(err.response?.data?.message || "Failed") }
    setLoading(false)
  }
  return (
    <>
      <div className="sheet-overlay" onClick={onClose} />
      <div className="sheet-content">
        <div className="sheet-handle" />
        <h3 style={{ fontWeight: 700, marginBottom: "0.75rem" }}>Extend Return Date</h3>
        <label className="label">New Return Date</label>
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ marginBottom: "1rem" }} />
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>{t("action.cancel")}</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleExtend} disabled={loading}>{t("action.save")}</button>
        </div>
      </div>
    </>
  )
}
