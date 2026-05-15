import { useState, useEffect } from "react"
import { useLanguage } from "../context/LanguageContext"
import { getAllRentals, extendRental, returnRental } from "../api/rentalApi"
import { addPayment } from "../api/rentalApi"
import { getWhatsAppUrl } from "../api/reminderApi"
import { getItemName, formatItems, formatINR } from "../utils/items"
import { Phone, MessageCircle, Check, Calendar, CreditCard, FileText } from "lucide-react"
import LedgerSheet from "../components/LedgerSheet"

export default function ActiveRentalsScreen() {
  const { t, language } = useLanguage()
  const [rentals, setRentals] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState("all")
  const [sheet, setSheet] = useState(null) // {type, rental}
  const [rates, setRates] = useState({})
  const [catalog, setCatalog] = useState([])

  useEffect(() => { 
    fetchRentals()
    import("../api/settingsApi").then(({ getSettings }) => {
      getSettings().then((res) => {
        const r = {}
        const data = res.data.data
        if (data.itemCatalog && data.itemCatalog.length > 0) {
          setCatalog(data.itemCatalog)
          data.itemCatalog.forEach((i) => { r[i.itemId] = i.rate })
        } else {
          data.itemRates?.forEach((ir) => { r[ir.itemId] = ir.rate })
        }
        setRates(r)
      }).catch(() => {})
    })
  }, [])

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
            <RentalCard key={r._id} rental={r} fmt={fmt} t={t} onAction={(type) => setSheet({ type, rental: r })} lang={language} rates={rates} catalog={catalog} />
          ))}
        </div>
      )}

      {/* Sheets */}
      {sheet?.type === "payment" && (
        <PaymentSheet rental={sheet.rental} fmt={fmt} t={t} onClose={() => setSheet(null)} onDone={() => { setSheet(null); fetchRentals() }} />
      )}
      {sheet?.type === "return" && (
        <ReturnSheet rental={sheet.rental} fmt={fmt} t={t} onClose={() => setSheet(null)} onDone={() => { setSheet(null); fetchRentals() }} catalog={catalog} rates={rates} />
      )}
      {sheet?.type === "extend" && (
        <ExtendSheet rental={sheet.rental} t={t} onClose={() => setSheet(null)} onDone={() => { setSheet(null); fetchRentals() }} catalog={catalog} />
      )}
      {sheet?.type === "ledger" && (
        <LedgerSheet rental={sheet.rental} t={t} language={language} onClose={() => setSheet(null)} catalog={catalog} />
      )}
    </div>
  )
}

function RentalCard({ rental, fmt, t, onAction, lang, rates, catalog }) {
  const r = rental
  const cust = r.customerId || {}
  const isPartial = r.status === "partial"
  const statusMap = { overdue: "status-overdue", due_today: "status-due-today", due_tomorrow: "status-due-tomorrow", active: "status-active" }
  const statusLabel = r.computedStatus === "overdue" ? `${Math.abs(r.daysLeft)} ${t("rental.daysOverdue")}`
    : r.computedStatus === "due_today" ? t("rental.dueToday")
    : r.computedStatus === "due_tomorrow" ? t("dashboard.dueTomorrow")
    : `${r.daysLeft} ${t("rental.daysLeft")}`

  const handleWhatsApp = async () => {
    try {
      const res = await getWhatsAppUrl(r._id)
      window.open(res.data.data.url, "_blank")
    } catch {
      window.open(`https://wa.me/91${cust.phone}`, "_blank")
    }
  }

  const getRate = (itemId) => rates?.[itemId] ?? 0
  
  let liveCost = r.status === "returned" ? (r.finalAmount || r.estimatedAmount) : r.estimatedAmount
  let remainingAmount = r.remaining

  if (r.status === "active" || r.status === "partial") {
    let total = 0
    
    if (r.status === "active") {
      r.items.forEach(item => {
        const itemExpected = Math.max(1, Math.ceil((new Date(item.expectedReturnDate) - new Date(r.startDate)) / 86400000))
        const actualDays = Math.max(1, Math.ceil((new Date() - new Date(r.startDate)) / 86400000))
        const daysToCharge = Math.max(itemExpected, actualDays)
        total += item.qty * daysToCharge * getRate(item.itemId)
      })
      liveCost = total
    } else if (r.status === "partial") {
      const accounted = {}
      r.items.forEach(i => accounted[i.itemId] = 0)
      
      const sortedReturns = [...(r.returnHistory || [])].sort((a, b) => new Date(a.date) - new Date(b.date))
      sortedReturns.forEach(ret => {
        const days = Math.max(1, Math.ceil((new Date(ret.date) - new Date(r.startDate)) / 86400000))
        ret.items.forEach(ri => {
          total += ri.qty * days * getRate(ri.itemId)
          accounted[ri.itemId] = (accounted[ri.itemId] || 0) + ri.qty
        })
      })
      
      r.items.forEach(item => {
        const remaining = item.qty - (accounted[item.itemId] || 0)
        if (remaining > 0) {
          const itemExpected = Math.max(1, Math.ceil((new Date(item.expectedReturnDate) - new Date(r.startDate)) / 86400000))
          const actualDays = Math.max(1, Math.ceil((new Date() - new Date(r.startDate)) / 86400000))
          const daysToCharge = Math.max(itemExpected, actualDays)
          total += remaining * daysToCharge * getRate(item.itemId)
        }
      })
      liveCost = total
    }
    remainingAmount = Math.max(0, liveCost - (r.totalPaid || 0))
  }

  return (
    <div className="card" style={isPartial ? { borderLeft: "3px solid var(--color-warning, #d97706)" } : {}}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "0.5rem" }}>
        <div>
          <span style={{ fontWeight: 700, fontSize: "0.9375rem" }}>{cust.name}</span>
          <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>{cust.phone}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.25rem" }}>
          <span className={`status-chip ${statusMap[r.computedStatus] || "status-active"}`}>{statusLabel}</span>
          {isPartial && <span style={{ fontSize: "0.625rem", fontWeight: 600, color: "var(--color-warning, #d97706)", background: "#fffbeb", padding: "0.125rem 0.375rem", borderRadius: "4px" }}>⚡ {t("rental.partialReturn") || "Partial"}</span>}
        </div>
      </div>
      <div style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)", marginBottom: "0.375rem" }}>
        {r.items.map((item) => {
          const returned = item.returnedQty || 0
          const remaining = item.qty - returned
          return (
            <span key={item.itemId} style={{ marginRight: "0.5rem" }}>
              {remaining === 0 ? (
                <span style={{ color: "var(--color-success)" }}>{getItemName(item.itemId, lang, catalog)} ✓ (All {item.qty} returned)</span>
              ) : (
                <>{getItemName(item.itemId, lang, catalog)} ×{remaining} ({new Date(item.expectedReturnDate).toLocaleDateString("en-IN")}){returned > 0 ? <span style={{ color: "var(--color-success)", fontSize: "0.75rem" }}> ({returned} ✓)</span> : null}</>
              )}
            </span>
          )
        })}
      </div>
      <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "0.5rem" }}>
        {new Date(r.startDate).toLocaleDateString("en-IN")} → {new Date(r.expectedReturnDate).toLocaleDateString("en-IN")}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
        <span style={{ fontSize: "0.8125rem" }}>Est: {fmt(liveCost)}</span>
        <span style={{ fontSize: "0.8125rem" }}>{t("customer.totalPaid")}: <span className="amount-paid">{fmt(r.totalPaid)}</span></span>
        <span className="amount-remaining" style={{ fontSize: "0.875rem" }}>{fmt(remainingAmount)}</span>
      </div>
      <div style={{ display: "flex", gap: "0.375rem", flexWrap: "wrap" }}>
        <a href={`tel:${cust.phone}`} className="btn btn-outline btn-sm"><Phone size={14} /> {t("action.call")}</a>
        <button onClick={handleWhatsApp} className="btn btn-outline btn-sm"><MessageCircle size={14} /> WA</button>
        <button className="btn btn-outline btn-sm" onClick={() => onAction("payment")}><CreditCard size={14} /> ₹</button>
        <button className="btn btn-outline btn-sm" onClick={() => onAction("extend")}><Calendar size={14} /></button>
        <button className="btn btn-primary btn-sm" onClick={() => onAction("return")}><Check size={14} /> {t("rental.confirmReturn") || "Return"}</button>
      </div>
      <button className="btn btn-outline" style={{ width: "100%", padding: "0.375rem", marginTop: "0.5rem", fontSize: "0.8125rem" }} onClick={() => onAction("ledger")}>
        <FileText size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.25rem" }} /> {t("rental.viewLedger") || "View Ledger"}
      </button>
    </div>
  )
}

function PaymentSheet({ rental, fmt, t, onClose, onDone }) {
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const handleSave = async () => {
    if (!amount || parseInt(amount) <= 0) return
    setLoading(true)
    setError("")
    try {
      await addPayment(rental._id, { amount: parseInt(amount), note })
      onDone()
    } catch (err) {
      setError(err.response?.data?.message || "Failed")
    }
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
        <input className="input" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} style={{ marginBottom: "0.75rem" }} />
        {error && <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "0.75rem" }}>{error}</p>}
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>{t("action.cancel")}</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSave} disabled={loading}>{loading ? "..." : t("action.save")}</button>
        </div>
      </div>
    </>
  )
}

function ReturnSheet({ rental, fmt, t, onClose, onDone, catalog, rates: passedRates }) {
  const { language } = useLanguage()
  const [date, setDate] = useState(new Date().toISOString().split("T")[0])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [rates, setRates] = useState({})
  const [mode, setMode] = useState("full") // "full" or "partial"

  // Build qty state for partial return — only items still out
  const availableItems = rental.items.filter((i) => (i.qty - (i.returnedQty || 0)) > 0)
  const [returnQtys, setReturnQtys] = useState(() => {
    const init = {}
    availableItems.forEach((i) => { init[i.itemId] = i.qty - (i.returnedQty || 0) })
    return init
  })

  useEffect(() => {
    if (passedRates && Object.keys(passedRates).length > 0) {
      setRates(passedRates)
    } else {
      import("../api/settingsApi").then(({ getSettings }) => {
        getSettings().then((res) => {
          const r = {}
          const data = res.data.data
          if (data.itemCatalog && data.itemCatalog.length > 0) {
            data.itemCatalog.forEach((i) => { r[i.itemId] = i.rate })
          } else {
            data.itemRates?.forEach((ir) => { r[ir.itemId] = ir.rate })
          }
          setRates(r)
        }).catch(() => {})
      })
    }
  }, [])

  const getRate = (itemId) => rates[itemId] ?? 0
  const actualDays = date ? Math.max(1, Math.ceil((new Date(date) - new Date(rental.startDate)) / 86400000)) : 0
  const expectedDays = Math.max(1, Math.ceil((new Date(rental.expectedReturnDate) - new Date(rental.startDate)) / 86400000))
  const daysDiff = actualDays - expectedDays
  const totalPaid = rental.totalPaid ?? (rental.payments || []).reduce((s, p) => s + p.amount, 0)

  // In partial mode, only selected items cost is shown for this return
  const returnCost = availableItems.reduce((sum, item) => {
    const qty = mode === "partial" ? (returnQtys[item.itemId] || 0) : (item.qty - (item.returnedQty || 0))
    return sum + getRate(item.itemId) * qty * actualDays
  }, 0)

  const handleReturn = async () => {
    setLoading(true)
    setError("")
    try {
      const body = { actualReturnDate: date }
      if (mode === "partial") {
        body.items = availableItems
          .filter((i) => (returnQtys[i.itemId] || 0) > 0)
          .map((i) => ({ itemId: i.itemId, qty: returnQtys[i.itemId] }))
        if (body.items.length === 0) { setError(t("error.required") || "Select items"); setLoading(false); return }
      }
      await returnRental(rental._id, body)
      onDone()
    } catch (err) {
      setError(err.response?.data?.message || "Failed")
    }
    setLoading(false)
  }

  const updateQty = (itemId, val) => {
    const max = availableItems.find((i) => i.itemId === itemId)?.qty - (availableItems.find((i) => i.itemId === itemId)?.returnedQty || 0)
    const num = Math.min(Math.max(0, parseInt(val) || 0), max || 0)
    setReturnQtys((prev) => ({ ...prev, [itemId]: num }))
  }

  return (
    <>
      <div className="sheet-overlay" onClick={onClose} />
      <div className="sheet-content">
        <div className="sheet-handle" />
        <h3 style={{ fontWeight: 700, marginBottom: "0.75rem" }}>{t("rental.markReturned") || "Mark Returned"}</h3>

        {/* Mode toggle — only show if items remain */}
        {availableItems.length > 1 && (
          <div style={{ display: "flex", gap: "0.375rem", marginBottom: "0.75rem" }}>
            {["full", "partial"].map((m) => (
              <button key={m} onClick={() => setMode(m)} style={{
                flex: 1, padding: "0.375rem", borderRadius: "0.375rem", border: "none", cursor: "pointer",
                fontSize: "0.8125rem", fontWeight: 600,
                background: mode === m ? "var(--color-primary)" : "var(--color-primary-50)",
                color: mode === m ? "white" : "var(--color-primary)",
              }}>
                {m === "full" ? (t("rental.returnAll") || "Return All") : (t("rental.partialReturn") || "Partial")}
              </button>
            ))}
          </div>
        )}

        {/* Partial: item quantity selectors */}
        {mode === "partial" && (
          <div style={{ marginBottom: "0.75rem" }}>
            {availableItems.map((item) => {
              const returned = item.returnedQty || 0
              const max = item.qty - returned
              return (
                <div key={item.itemId} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.375rem 0", borderBottom: "1px solid var(--color-border)" }}>
                  <div>
                    <div style={{ fontSize: "0.8125rem", fontWeight: 600 }}>{getItemName(item.itemId, language, catalog)}</div>
                    <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)", marginTop: "0.125rem" }}>
                      {t("rental.totalRented")}: {item.qty} &bull; {t("rental.alreadyReturned")}: {returned} &bull; {t("rental.left")}: {max}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                    <button className="btn-icon" onClick={() => updateQty(item.itemId, (returnQtys[item.itemId] || 0) - 1)} style={{ width: "1.5rem", height: "1.5rem", fontSize: "0.875rem" }}>−</button>
                    <input className="input" inputMode="numeric" value={returnQtys[item.itemId] || 0}
                      onChange={(e) => updateQty(item.itemId, e.target.value)}
                      style={{ width: "2.5rem", textAlign: "center", padding: "0.125rem", fontSize: "0.8125rem" }} />
                    <button className="btn-icon" onClick={() => updateQty(item.itemId, (returnQtys[item.itemId] || 0) + 1)} style={{ width: "1.5rem", height: "1.5rem", fontSize: "0.875rem" }}>+</button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Return Date */}
        <label className="label">{t("rental.actualReturnDate") || "Actual Return Date"}</label>
        <input className="input" type="date" value={date} min={rental.startDate.split("T")[0]} onChange={(e) => setDate(e.target.value)} style={{ marginBottom: "0.75rem" }} />

        {/* Early / Late indicator */}
        {date && (
          <div style={{
            textAlign: "center", padding: "0.375rem 0.75rem", borderRadius: "0.5rem", marginBottom: "0.75rem",
            fontSize: "0.8125rem", fontWeight: 600,
            background: daysDiff < 0 ? "#dcfce7" : daysDiff > 0 ? "#fef2f2" : "var(--color-primary-50)",
            color: daysDiff < 0 ? "var(--color-success)" : daysDiff > 0 ? "var(--color-danger)" : "var(--color-primary)",
          }}>
            {daysDiff < 0 ? `${Math.abs(daysDiff)} ${t("rental.daysEarly") || "days early"}` : daysDiff > 0 ? `${daysDiff} ${t("rental.daysLate") || "days late"}` : t("rental.onTime") || "On time"} ({actualDays} {t("rental.days")})
          </div>
        )}

        {/* Cost preview */}
        {date && actualDays > 0 && (
          <div className="card" style={{ marginBottom: "0.75rem", padding: "0.625rem", fontSize: "0.8125rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
              <span>{mode === "partial" ? (t("rental.thisBatchCost") || "This batch") : (t("rental.finalAmount") || "Final")}</span>
              <span>{fmt(returnCost)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--color-text-muted)", fontSize: "0.75rem" }}>
              <span>{t("customer.totalPaid")}</span>
              <span>{fmt(totalPaid)}</span>
            </div>
          </div>
        )}

        {error && <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "0.75rem" }}>{error}</p>}

        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>{t("action.cancel")}</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleReturn} disabled={loading}>
            {loading ? "..." : <><Check size={16} /> {t("rental.confirmReturn") || "Return"}</>}
          </button>
        </div>
      </div>
    </>
  )
}

function ExtendSheet({ rental, t, onClose, onDone, catalog }) {
  const { language } = useLanguage()
  const availableItems = rental.items.filter((i) => (i.qty - (i.returnedQty || 0)) > 0)
  
  const [globalDate, setGlobalDate] = useState("")
  const [itemDates, setItemDates] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleExtend = async () => {
    setLoading(true)
    setError("")
    try {
      const itemExtensions = Object.entries(itemDates)
        .filter(([itemId, date]) => date)
        .map(([itemId, date]) => ({ itemId, newReturnDate: date }))

      if (itemExtensions.length > 0) {
        await extendRental(rental._id, { itemExtensions })
      } else if (globalDate) {
        await extendRental(rental._id, { newReturnDate: globalDate })
      } else {
        setError(t("error.required") || "Please select a date")
        setLoading(false)
        return
      }
      onDone()
    } catch (err) {
      setError(err.response?.data?.message || "Failed")
    }
    setLoading(false)
  }

  return (
    <>
      <div className="sheet-overlay" onClick={onClose} />
      <div className="sheet-content">
        <div className="sheet-handle" />
        <h3 style={{ fontWeight: 700, marginBottom: "0.75rem" }}>{t("rental.extendDate") || "Extend Return Date"}</h3>
        
        <label className="label">{t("rental.newReturnDate") || "New Return Date"} (Master)</label>
        <input className="input" type="date" value={globalDate} min={rental.startDate.split("T")[0]} onChange={(e) => setGlobalDate(e.target.value)} style={{ marginBottom: "1rem" }} />

        {availableItems.length > 0 && (
          <div className="card" style={{ marginBottom: "1rem" }}>
            <h4 style={{ fontWeight: 600, fontSize: "0.875rem", marginBottom: "0.75rem", color: "var(--color-primary)" }}>Extend Specific Items</h4>
            {availableItems.map(item => (
              <div key={item.itemId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                <div>
                  <div style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{getItemName(item.itemId, language, catalog)}</div>
                  <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)" }}>Current: {new Date(item.expectedReturnDate).toLocaleDateString("en-IN")}</div>
                </div>
                <input 
                  type="date" 
                  className="input" 
                  style={{ width: "135px", padding: "0.25rem 0.5rem", fontSize: "0.8125rem" }} 
                  value={itemDates[item.itemId] || ""} 
                  onChange={(e) => setItemDates(p => ({...p, [item.itemId]: e.target.value}))}
                  min={rental.startDate.split("T")[0]}
                />
              </div>
            ))}
          </div>
        )}

        {error && <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "0.75rem" }}>{error}</p>}
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>{t("action.cancel")}</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleExtend} disabled={loading}>{loading ? "..." : t("action.save")}</button>
        </div>
      </div>
    </>
  )
}
