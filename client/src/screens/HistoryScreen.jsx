import { useState, useEffect } from "react"
import { useLanguage } from "../context/LanguageContext"
import { getHistory } from "../api/rentalApi"
import { formatItems, formatINR } from "../utils/items"
import { getSettings } from "../api/settingsApi"
import { Search, ChevronDown, ChevronUp, FileText } from "lucide-react"
import LedgerSheet from "../components/LedgerSheet"

export default function HistoryScreen() {
  const { t, language } = useLanguage()
  const [rentals, setRentals] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState("")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [expanded, setExpanded] = useState(null)
  const [ledgerRental, setLedgerRental] = useState(null)
  const [catalog, setCatalog] = useState([])

  useEffect(() => {
    getSettings().then((res) => {
      if (res.data.data.itemCatalog) setCatalog(res.data.data.itemCatalog)
    }).catch(() => {})
  }, [])

  const fetchHistory = async (p = 1) => {
    try {
      setLoading(true)
      const params = { page: p, limit: 20 }
      if (fromDate) params.from = fromDate
      if (toDate) params.to = toDate
      const res = await getHistory(params)
      if (p === 1) setRentals(res.data.data)
      else setRentals((prev) => [...prev, ...res.data.data])
      setTotal(res.data.pagination.total)
      setPage(p)
    } catch (err) { console.error(err) }
    setLoading(false)
  }

  useEffect(() => { fetchHistory(1) }, [fromDate, toDate])

  const fmt = formatINR

  const filtered = query.trim()
    ? rentals.filter((r) => {
        const c = r.customerId
        return c?.name?.toLowerCase().includes(query.toLowerCase()) || c?.phone?.includes(query)
      })
    : rentals

  const totalCollected = rentals.reduce((s, r) => s + (r.totalPaid || 0), 0)
  const totalOutstanding = rentals.reduce((s, r) => s + (r.remaining || 0), 0)

  return (
    <div className="page-container animate-fade-in">
      <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "1rem" }}>{t("nav.history")}</h2>

      {/* Search */}
      <div style={{ position: "relative", marginBottom: "0.75rem" }}>
        <Search size={18} style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-muted)" }} />
        <input className="input" style={{ paddingLeft: "2.5rem" }} placeholder={t("customer.search")} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {/* Date filters */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        <div style={{ flex: 1 }}>
          <label className="label">From</label>
          <input className="input" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </div>
        <div style={{ flex: 1 }}>
          <label className="label">To</label>
          <input className="input" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>
      </div>

      {/* Summary */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem", marginBottom: "1rem" }}>
        <div className="card" style={{ textAlign: "center", padding: "0.625rem" }}>
          <div style={{ fontWeight: 700 }}>{total}</div>
          <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)" }}>Rentals</div>
        </div>
        <div className="card" style={{ textAlign: "center", padding: "0.625rem" }}>
          <div style={{ fontWeight: 700, color: "var(--color-success)" }}>{fmt(totalCollected)}</div>
          <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)" }}>Collected</div>
        </div>
        <div className="card" style={{ textAlign: "center", padding: "0.625rem" }}>
          <div style={{ fontWeight: 700, color: "var(--color-danger)" }}>{fmt(totalOutstanding)}</div>
          <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)" }}>Outstanding</div>
        </div>
      </div>

      {/* List */}
      {loading && page === 1 ? (
        <div className="spinner-center"><div className="spinner" /></div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "2rem", color: "var(--color-text-muted)" }}>No history</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {filtered.map((r) => {
            const c = r.customerId || {}
            const isOpen = expanded === r._id
            return (
              <div key={r._id} className="card" style={{ cursor: "pointer" }} onClick={() => setExpanded(isOpen ? null : r._id)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <span style={{ fontWeight: 600, fontSize: "0.9375rem" }}>{c.name}</span>
                    <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
                      {new Date(r.startDate).toLocaleDateString("en-IN")} → {r.actualReturnDate ? new Date(r.actualReturnDate).toLocaleDateString("en-IN") : "—"}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontWeight: 700 }}>{fmt(r.finalAmount || r.estimatedAmount)}</div>
                    {r.remaining > 0 && <span className="amount-remaining" style={{ fontSize: "0.75rem" }}>{fmt(r.remaining)} due</span>}
                  </div>
                </div>
                {isOpen && (
                  <div style={{ marginTop: "0.75rem", paddingTop: "0.75rem", borderTop: "1px solid var(--color-border)", fontSize: "0.8125rem" }}>
                    <div style={{ marginBottom: "0.375rem" }}>Items: {formatItems(r.items, language, catalog)}</div>
                    <div style={{ marginBottom: "0.375rem" }}>Paid: <span className="amount-paid">{fmt(r.totalPaid)}</span></div>
                    {r.payments?.length > 0 && (
                      <div style={{ marginTop: "0.375rem" }}>
                        {r.payments.map((p, i) => (
                          <div key={i} style={{ display: "flex", justifyContent: "space-between", color: "var(--color-text-muted)", fontSize: "0.75rem" }}>
                            <span>{new Date(p.date).toLocaleDateString("en-IN")} {p.note && `— ${p.note}`}</span>
                            <span>{fmt(p.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    <button 
                      className="btn btn-outline" 
                      style={{ width: "100%", marginTop: "0.75rem", padding: "0.5rem" }} 
                      onClick={(e) => { e.stopPropagation(); setLedgerRental(r); }}
                    >
                      <FileText size={16} /> View Detailed Ledger
                    </button>
                  </div>
                )}
              </div>
            )
          })}
          {rentals.length < total && (
            <button className="btn btn-outline" style={{ width: "100%" }} onClick={() => fetchHistory(page + 1)} disabled={loading}>
              {loading ? "..." : "Load More"}
            </button>
          )}
        </div>
      )}
      
      {ledgerRental && (
        <LedgerSheet 
          rental={ledgerRental} 
          onClose={() => setLedgerRental(null)} 
          t={t} 
          language={language}
          catalog={catalog}
        />
      )}
    </div>
  )
}
