import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useLanguage } from "../context/LanguageContext"
import { searchCustomers, createCustomer } from "../api/customerApi"
import { createRental } from "../api/rentalApi"
import { getSettings } from "../api/settingsApi"
import { getItemName, formatINR } from "../utils/items"
import { ArrowLeft, ArrowRight, Check, Search, Plus, X } from "lucide-react"

export default function NewRentalScreen() {
  const { t, language } = useLanguage()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [rates, setRates] = useState({})
  const [catalog, setCatalog] = useState([])

  // State
  const [customer, setCustomer] = useState(null)
  const [items, setItems] = useState({})
  const [itemDates, setItemDates] = useState({}) // { itemId: dateString }
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0])
  const [returnDate, setReturnDate] = useState("")
  const [advance, setAdvance] = useState("")
  const [notes, setNotes] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    getSettings().then((res) => {
      const r = {}
      const data = res.data.data
      // Use itemCatalog if available, fall back to itemRates
      if (data.itemCatalog && data.itemCatalog.length > 0) {
        setCatalog(data.itemCatalog.filter((i) => i.active !== false))
        data.itemCatalog.forEach((i) => { r[i.itemId] = i.rate })
      } else {
        data.itemRates?.forEach((ir) => { r[ir.itemId] = ir.rate })
      }
      setRates(r)
    }).catch(() => {})
  }, [])

  const getRate = (id) => rates[id] ?? 0
  const getName = (item) => getItemName(item.itemId || item.id, language, catalog)
  const selectedItems = Object.entries(items).filter(([, qty]) => qty > 0)
  const days = startDate && returnDate ? Math.max(1, Math.ceil((new Date(returnDate) - new Date(startDate)) / 86400000)) : 0
  const getDays = (targetDate) => targetDate && startDate ? Math.max(1, Math.ceil((new Date(targetDate) - new Date(startDate)) / 86400000)) : 0
  const total = selectedItems.reduce((s, [id, qty]) => s + getRate(id) * qty * getDays(itemDates[id] || returnDate), 0)
  const remaining = total - (parseInt(advance) || 0)

  const fmt = formatINR

  const canNext = () => {
    if (step === 1) return !!customer
    if (step === 2) return selectedItems.length > 0
    if (step === 3) return startDate && returnDate && days > 0
    if (step === 4) return true
    return true
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError("")
    try {
      await createRental({
        customerId: customer._id,
        items: selectedItems.map(([itemId, qty]) => ({ 
          itemId, 
          qty,
          expectedReturnDate: itemDates[itemId] || returnDate
        })),
        startDate,
        expectedReturnDate: returnDate,
        advancePayment: parseInt(advance) || 0,
        notes,
      })
      navigate("/", { replace: true })
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create rental")
    }
    setLoading(false)
  }

  const stepLabels = [t("rental.selectCustomer"), t("rental.selectItems"), t("rental.startDate"), t("payment.advance"), t("action.confirm")]

  return (
    <div className="page-container animate-fade-in">
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
        <button className="btn-icon" onClick={() => step > 1 ? setStep(step - 1) : navigate(-1)}>
          <ArrowLeft size={22} />
        </button>
        <h2 style={{ fontSize: "1.125rem", fontWeight: 700, flex: 1 }}>{t("rental.new")}</h2>
        <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>{step}/5</span>
      </div>

      {/* Step Indicator */}
      <div style={{ display: "flex", gap: "0.25rem", marginBottom: "1.25rem" }}>
        {[1, 2, 3, 4, 5].map((s) => (
          <div key={s} style={{
            flex: 1, height: "0.25rem", borderRadius: "999px",
            background: s <= step ? "var(--color-primary)" : "var(--color-border)",
            transition: "background 0.3s",
          }} />
        ))}
      </div>

      {/* Step 1: Customer */}
      {step === 1 && <CustomerStep customer={customer} setCustomer={setCustomer} t={t} />}

      {/* Step 2: Items */}
      {step === 2 && (
        <div>
          <p className="label" style={{ marginBottom: "0.75rem" }}>{stepLabels[1]}</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
            {catalog.map((item) => {
              const qty = items[item.itemId] || 0
              return (
                <div key={item.itemId} className="card" style={{
                  padding: "0.75rem",
                  border: qty > 0 ? "2px solid var(--color-primary)" : undefined,
                  background: qty > 0 ? "var(--color-primary-50)" : undefined,
                }}>
                  <div style={{ fontWeight: 600, fontSize: "0.8125rem", marginBottom: "0.25rem" }}>{getName(item)}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "0.5rem" }}>Rs.{getRate(item.itemId)}/day</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                    <button className="btn btn-outline btn-sm" style={{ padding: "0.25rem 0.5rem", minWidth: "2rem" }}
                      onClick={() => setItems((p) => ({ ...p, [item.itemId]: Math.max(0, (p[item.itemId] || 0) - 1) }))}>−</button>
                    <input
                      inputMode="numeric"
                      value={qty || ""}
                      placeholder="0"
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "")
                        const num = val === "" ? 0 : parseInt(val, 10)
                        setItems((p) => ({ ...p, [item.itemId]: num }))
                      }}
                      style={{
                        width: "3rem", textAlign: "center", fontWeight: 700,
                        fontSize: "0.875rem", padding: "0.25rem",
                        border: "1px solid var(--color-border)", borderRadius: "0.375rem",
                        background: "var(--color-surface)", color: "var(--color-text)",
                      }}
                    />
                    <button className="btn btn-outline btn-sm" style={{ padding: "0.25rem 0.5rem", minWidth: "2rem" }}
                      onClick={() => setItems((p) => ({ ...p, [item.itemId]: (p[item.itemId] || 0) + 1 }))}>+</button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Step 3: Dates */}
      {step === 3 && (
        <div>
          <div style={{ marginBottom: "1rem" }}>
            <label className="label">{t("rental.startDate")}</label>
            <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div style={{ marginBottom: "1rem" }}>
            <label className="label">{t("rental.returnDate")} (Master)</label>
            <input className="input" type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} min={startDate} />
          </div>
          {days > 0 && (
            <div className="card" style={{ marginBottom: "1rem" }}>
              <h4 style={{ fontWeight: 600, fontSize: "0.875rem", marginBottom: "0.75rem", color: "var(--color-primary)" }}>Item Return Dates</h4>
              {selectedItems.map(([id, qty]) => {
                const itemDays = getDays(itemDates[id] || returnDate)
                return (
                  <div key={id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <span style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{getItemName(id, language, catalog)}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", fontWeight: 600 }}>({itemDays} {t("rental.days") || "days"})</span>
                      <input 
                        type="date" 
                        className="input" 
                        style={{ width: "135px", padding: "0.25rem 0.5rem", fontSize: "0.8125rem" }} 
                        value={itemDates[id] || returnDate} 
                        onChange={(e) => setItemDates(p => ({...p, [id]: e.target.value}))}
                        min={startDate}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Step 4: Payment */}
      {step === 4 && (
        <div>
          <div className="card" style={{ marginBottom: "1rem" }}>
            <p className="label">{t("rental.estimatedRent")}</p>
            {selectedItems.map(([id, qty]) => {
              const itemDays = getDays(itemDates[id] || returnDate)
              return (
                <div key={id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem", padding: "0.25rem 0" }}>
                  <span>{getItemName(id, language, catalog)} × {qty} × {itemDays}d × ₹{getRate(id)}</span>
                  <span style={{ fontWeight: 600 }}>{fmt(getRate(id) * qty * itemDays)}</span>
                </div>
              )
            })}
            <div style={{ borderTop: "1px solid var(--color-border)", marginTop: "0.5rem", paddingTop: "0.5rem", display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
              <span>Total</span><span>{fmt(total)}</span>
            </div>
          </div>
          <div style={{ marginBottom: "1rem" }}>
            <label className="label">{t("payment.advance")}</label>
            <input className="input" inputMode="numeric" value={advance} onChange={(e) => setAdvance(e.target.value.replace(/\D/g, ""))} placeholder="0" />
          </div>
          <div className="card" style={{ background: remaining > 0 ? "var(--color-danger-light)" : "var(--color-success-light)", textAlign: "center" }}>
            <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{t("payment.remaining")}</span>
            <div style={{ fontSize: "1.25rem", fontWeight: 700, color: remaining > 0 ? "var(--color-danger)" : "var(--color-success)" }}>
              {fmt(Math.max(0, remaining))}
            </div>
          </div>
          <div style={{ marginTop: "1rem" }}>
            <label className="label">Notes</label>
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
      )}

      {/* Step 5: Confirm */}
      {step === 5 && (
        <div className="card">
          <h3 style={{ fontWeight: 700, marginBottom: "0.75rem" }}>{t("action.confirm")}</h3>
          <div style={{ fontSize: "0.875rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <div><strong>{t("customer.name")}:</strong> {customer?.name} ({customer?.phone})</div>
            <div><strong>Items:</strong> {selectedItems.map(([id, qty]) => `${getItemName(id, language, catalog)} ×${qty}`).join(", ")}</div>
            <div><strong>{t("rental.days")}:</strong> {days}</div>
            <div><strong>Total:</strong> {fmt(total)}</div>
            <div><strong>{t("payment.advance")}:</strong> {fmt(parseInt(advance) || 0)}</div>
            <div style={{ fontWeight: 700, color: remaining > 0 ? "var(--color-danger)" : "var(--color-success)" }}>
              <strong>{t("payment.remaining")}:</strong> {fmt(Math.max(0, remaining))}
            </div>
            {notes && <div><strong>Notes:</strong> {notes}</div>}
          </div>
          {error && <p style={{ color: "var(--color-danger)", marginTop: "0.75rem", fontSize: "0.8125rem" }}>{error}</p>}
        </div>
      )}

      {/* Navigation Buttons */}
      <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
        {step > 1 && (
          <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setStep(step - 1)}>
            <ArrowLeft size={16} /> {t("action.back")}
          </button>
        )}
        {step < 5 ? (
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setStep(step + 1)} disabled={!canNext()}>
            {stepLabels[step] || "Next"} <ArrowRight size={16} />
          </button>
        ) : (
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSubmit} disabled={loading}>
            {loading ? "..." : <><Check size={16} /> {t("rental.startRental")}</>}
          </button>
        )}
      </div>
    </div>
  )
}

function CustomerStep({ customer, setCustomer, t }) {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState([])
  const [showAdd, setShowAdd] = useState(false)

  useEffect(() => {
    if (!query.trim()) { setResults([]); return }
    const timer = setTimeout(async () => {
      try {
        const res = await searchCustomers(query)
        setResults(res.data.data)
      } catch {}
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  if (customer) {
    return (
      <div className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontWeight: 600 }}>{customer.name}</div>
          <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>{customer.phone}</div>
        </div>
        <button className="btn-icon" onClick={() => setCustomer(null)}><X size={18} /></button>
      </div>
    )
  }

  return (
    <div>
      <div style={{ position: "relative", marginBottom: "0.75rem" }}>
        <Search size={18} style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-muted)" }} />
        <input className="input" style={{ paddingLeft: "2.5rem" }} placeholder={t("customer.search")} value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
      </div>
      {results.map((c) => (
        <div key={c._id} className="card" style={{ cursor: "pointer", marginBottom: "0.5rem", display: "flex", alignItems: "center", justifyContent: "space-between" }} onClick={() => setCustomer(c)}>
          <div>
            <div style={{ fontWeight: 600 }}>{c.name}</div>
            <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>{c.phone}</div>
          </div>
          <Check size={18} color="var(--color-primary)" />
        </div>
      ))}
      <button className="btn btn-outline" style={{ width: "100%", marginTop: "0.5rem" }} onClick={() => setShowAdd(true)}>
        <Plus size={16} /> {t("customer.addNew")}
      </button>
      {showAdd && <InlineAddCustomer onAdded={(c) => { setCustomer(c); setShowAdd(false) }} onClose={() => setShowAdd(false)} t={t} />}
    </div>
  )
}

function InlineAddCustomer({ onAdded, onClose, t }) {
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
      const res = await createCustomer({ name: name.trim(), phone })
      onAdded(res.data.data)
    } catch (err) {
      const msg = err.response?.data?.message || "Failed"
      // Map backend message to localized version
      if (msg.toLowerCase().includes("phone number already exists") || msg.toLowerCase().includes("duplicate")) {
        setError(t("error.duplicatePhone") || msg)
      } else {
        setError(msg)
      }
    }
    setLoading(false)
  }
  return (
    <div className="card" style={{ marginTop: "0.75rem" }}>
      <input className="input" placeholder={t("customer.name")} value={name} onChange={(e) => setName(e.target.value)} style={{ marginBottom: "0.5rem" }} />
      <input className="input" inputMode="numeric" placeholder="9876543210" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} style={{ marginBottom: "0.5rem" }} />
      {error && <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>{error}</p>}
      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={onClose}>{t("action.cancel")}</button>
        <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={handleSave} disabled={loading}>{t("action.save")}</button>
      </div>
    </div>
  )
}
