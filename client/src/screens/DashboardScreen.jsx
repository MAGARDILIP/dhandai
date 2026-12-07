import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useLanguage } from "../context/LanguageContext"
import { getDashboard, getUnpaidRentals, addPayment } from "../api/rentalApi"
import { getPendingReminders, markReminderSent, getWhatsAppUrl } from "../api/reminderApi"
import { formatINR, formatItems } from "../utils/items"
import { launchWhatsApp } from "../utils/whatsapp"
import { getSettings } from "../api/settingsApi"
import { AlertTriangle, Clock, CalendarCheck, Package, TrendingUp, IndianRupee, Bell, BarChart2, Phone, MessageCircle, Settings, ChevronDown, ChevronUp, Wallet, CreditCard } from "lucide-react"

export default function DashboardScreen() {
  const { t, language } = useLanguage()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showReminders, setShowReminders] = useState(false)
  const [pending, setPending] = useState([])
  const [pendingLoading, setPendingLoading] = useState(false)
  const [showUnpaid, setShowUnpaid] = useState(false)
  const [unpaidData, setUnpaidData] = useState(null)
  const [unpaidLoading, setUnpaidLoading] = useState(false)
  const [expandedCustomer, setExpandedCustomer] = useState(null)
  const [payingRental, setPayingRental] = useState(null)
  const [payAmount, setPayAmount] = useState("")
  const [payLoading, setPayLoading] = useState(false)
  const [sendingWaId, setSendingWaId] = useState(null)
  const [catalog, setCatalog] = useState([])

  useEffect(() => {
    getDashboard().then((res) => setData(res.data.data)).catch(console.error).finally(() => setLoading(false))
    getSettings().then((res) => {
      if (res.data.data.itemCatalog) setCatalog(res.data.data.itemCatalog)
    }).catch(() => {})
  }, [])

  const fmt = formatINR

  const handleShowReminders = async () => {
    if (showReminders) { setShowReminders(false); return }
    setPendingLoading(true)
    try {
      const res = await getPendingReminders()
      setPending(res.data.data.pending)
    } catch (err) { console.error(err) }
    setPendingLoading(false)
    setShowReminders(true)
  }

  const handleWhatsApp = async (rentalId, phone, preloadedUrl) => {
    setSendingWaId(rentalId)
    try {
      await launchWhatsApp({ preloadedUrl, rentalId, phone, getWhatsAppUrl })
      if (rentalId) {
        await markReminderSent(rentalId).catch(() => {})
        setPending((prev) => prev.map((p) =>
          p.rentalId === rentalId ? { ...p, sent: true } : p
        ))
      }
    } finally {
      setSendingWaId(null)
    }
  }

  const handleShowUnpaid = async () => {
    if (showUnpaid) { setShowUnpaid(false); return }
    setUnpaidLoading(true)
    try {
      const res = await getUnpaidRentals()
      setUnpaidData(res.data.data)
    } catch (err) { console.error(err) }
    setUnpaidLoading(false)
    setShowUnpaid(true)
  }

  const handleQuickPay = async (rentalId) => {
    const amt = parseInt(payAmount)
    if (!amt || amt <= 0) return
    setPayLoading(true)
    try {
      await addPayment(rentalId, { amount: amt, note: "Quick payment from dashboard" })
      setPayingRental(null)
      setPayAmount("")
      // Refresh unpaid data
      const res = await getUnpaidRentals()
      setUnpaidData(res.data.data)
      // Refresh dashboard too
      const dashRes = await getDashboard()
      setData(dashRes.data.data)
    } catch (err) { console.error(err) }
    setPayLoading(false)
  }

  if (loading) return <div className="spinner-center"><div className="spinner" /></div>

  const summaryCards = [
    { icon: AlertTriangle, label: t("dashboard.overdue"), value: data?.overdue || 0, color: "#dc2626", bg: "#fef2f2" },
    { icon: Clock, label: t("dashboard.dueToday"), value: data?.dueToday || 0, color: "#d97706", bg: "#fffbeb" },
    { icon: CalendarCheck, label: t("dashboard.dueTomorrow"), value: data?.dueTomorrow || 0, color: "#2563eb", bg: "#eff6ff" },
    { icon: Package, label: t("dashboard.active"), value: data?.active || 0, color: "#16a34a", bg: "#f0fdf4" },
  ]

  const typeLabel = { overdue: "⏰ Overdue", duedate: "📅 Due Today", "1day": "🔔 Tomorrow" }
  const typeColor = { overdue: "#dc2626", duedate: "#d97706", "1day": "#2563eb" }

  return (
    <div className="page-container animate-fade-in">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: 700 }}>{t("dashboard.title")}</h2>
        <div style={{ display: "flex", gap: "0.375rem" }}>
          <button className="btn-icon" onClick={() => navigate("/reports")}><BarChart2 size={20} /></button>
          <button className="btn-icon" onClick={() => navigate("/settings")}><Settings size={20} /></button>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", marginBottom: "1.25rem" }}>
        {summaryCards.map((c) => (
          <div key={c.label} className="card" style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.875rem" }}>
            <div style={{ width: "2.5rem", height: "2.5rem", borderRadius: "0.625rem", background: c.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <c.icon size={20} color={c.color} />
            </div>
            <div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, color: c.color, lineHeight: 1 }}>{c.value}</div>
              <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)" }}>{c.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Earnings + Outstanding */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", marginBottom: "1.25rem" }}>
        <div className="card" style={{ textAlign: "center" }}>
          <TrendingUp size={20} color="var(--color-success)" style={{ margin: "0 auto 0.375rem" }} />
          <div style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--color-success)" }}>{fmt(data?.monthlyEarnings)}</div>
          <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)" }}>{t("dashboard.monthlyEarnings")}</div>
        </div>
        <div className="card" style={{ textAlign: "center" }}>
          <IndianRupee size={20} color="var(--color-danger)" style={{ margin: "0 auto 0.375rem" }} />
          <div style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--color-danger)" }}>{fmt(data?.totalOutstanding)}</div>
          <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)" }}>{t("dashboard.totalOutstanding")}</div>
        </div>
      </div>

      {/* Unpaid Customers Button */}
      <button
        className="btn btn-outline"
        style={{ width: "100%", marginBottom: "0.75rem", color: "var(--color-danger)", borderColor: "var(--color-danger)" }}
        onClick={handleShowUnpaid}
      >
        <Wallet size={16} />
        {showUnpaid ? t("dashboard.hideUnpaid") || "Hide Unpaid" : t("dashboard.showUnpaid") || "Unpaid Customers"}
        {showUnpaid ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {/* Unpaid Customers List */}
      {showUnpaid && (
        <div style={{ marginBottom: "1.25rem" }}>
          {unpaidLoading ? (
            <div className="spinner-center"><div className="spinner" /></div>
          ) : !unpaidData || unpaidData.customers.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "1.5rem", color: "var(--color-success)" }}>
              ✅ {t("dashboard.allPaid") || "All customers are fully paid!"}
            </div>
          ) : (
            <>
              <div className="card" style={{ textAlign: "center", marginBottom: "0.75rem", padding: "0.625rem" }}>
                <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>{t("dashboard.totalUnpaid") || "Total Unpaid"}: </span>
                <span style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--color-danger)" }}>{fmt(unpaidData.totalUnpaidAmount)}</span>
                <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}> ({unpaidData.totalCustomers} {t("nav.customers")?.toLowerCase()})</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {unpaidData.customers.map((c) => (
                  <div key={c.customer._id} className="card" style={{ borderLeft: "3px solid var(--color-danger)" }}>
                    <div
                      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
                      onClick={() => setExpandedCustomer(expandedCustomer === c.customer._id ? null : c.customer._id)}
                    >
                      <div>
                        <span style={{ fontWeight: 600 }}>{c.customer.name}</span>
                        <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginLeft: "0.5rem" }}>{c.customer.phone}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <span className="amount-remaining">{fmt(c.totalUnpaid)}</span>
                        {expandedCustomer === c.customer._id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </div>
                    </div>

                    {/* Expanded: individual rentals */}
                    {expandedCustomer === c.customer._id && (
                      <div style={{ marginTop: "0.75rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                        {c.rentals.map((r) => (
                          <div key={r.rentalId} style={{
                            background: "var(--color-surface)", borderRadius: "0.375rem", padding: "0.625rem",
                            fontSize: "0.8125rem",
                          }}>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.25rem" }}>
                              <span>{formatItems(r.items, language, catalog)}</span>
                              <span className={`status-chip ${r.status === "returned" ? "status-returned" : "status-active"}`} style={{ fontSize: "0.6875rem" }}>
                                {r.status === "returned" ? t("nav.history") : t("nav.active")}
                              </span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--color-text-muted)", fontSize: "0.75rem" }}>
                              <span>{new Date(r.startDate).toLocaleDateString("en-IN")}</span>
                              <span>{t("customer.totalPaid")}: {fmt(r.totalPaid)} / {fmt(r.amount)}</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.375rem" }}>
                              <span style={{ fontWeight: 700, color: "var(--color-danger)" }}>{t("payment.remaining")}: {fmt(r.remaining)}</span>
                              {payingRental === r.rentalId ? (
                                <div style={{ display: "flex", gap: "0.25rem", alignItems: "center" }}>
                                  <input
                                    className="input" inputMode="numeric" placeholder="₹"
                                    value={payAmount} onChange={(e) => setPayAmount(e.target.value.replace(/\D/g, ""))}
                                    style={{ width: "5rem", padding: "0.25rem 0.5rem", fontSize: "0.8125rem" }}
                                    autoFocus
                                  />
                                  <button className="btn btn-primary btn-sm" style={{ padding: "0.25rem 0.5rem" }}
                                    onClick={() => handleQuickPay(r.rentalId)} disabled={payLoading}>
                                    {payLoading ? "..." : "✓"}
                                  </button>
                                  <button className="btn btn-outline btn-sm" style={{ padding: "0.25rem 0.5rem" }}
                                    onClick={() => { setPayingRental(null); setPayAmount("") }}>✕</button>
                                </div>
                              ) : (
                                <button className="btn btn-outline btn-sm" style={{ padding: "0.25rem 0.5rem" }}
                                  onClick={() => { setPayingRental(r.rentalId); setPayAmount("") }}>
                                  <CreditCard size={12} /> {t("payment.addPayment")}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                        <div style={{ display: "flex", gap: "0.375rem" }}>
                          <a href={`tel:${c.customer.phone}`} className="btn btn-outline btn-sm" style={{ flex: 1 }}>
                            <Phone size={14} /> {t("action.call")}
                          </a>
                          <button onClick={() => handleWhatsApp(c.rentals[0]?.rentalId, c.customer.phone, c.rentals[0]?.whatsappUrl)} className="btn btn-outline btn-sm" style={{ flex: 1 }} disabled={sendingWaId === c.rentals[0]?.rentalId}>
                            <MessageCircle size={14} /> {sendingWaId === c.rentals[0]?.rentalId ? "..." : "WA"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* WhatsApp Reminders Button */}
      <button className="btn btn-primary" style={{ width: "100%", marginBottom: "0.75rem" }} onClick={handleShowReminders}>
        <MessageCircle size={16} />
        {showReminders ? "Hide" : `WhatsApp Reminders (${(data?.overdue || 0) + (data?.dueToday || 0) + (data?.dueTomorrow || 0)})`}
        {showReminders ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {/* Pending Reminders List */}
      {showReminders && (
        <div style={{ marginBottom: "1.25rem" }}>
          {pendingLoading ? (
            <div className="spinner-center"><div className="spinner" /></div>
          ) : pending.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "1.5rem", color: "var(--color-text-muted)" }}>
              ✅ No pending reminders!
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {pending.map((p) => (
                <div key={p.rentalId} className="card" style={{
                  borderLeft: `3px solid ${typeColor[p.type]}`,
                  opacity: p.sent ? 0.5 : 1,
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.375rem" }}>
                    <div>
                      <span style={{ fontWeight: 600 }}>{p.customer.name}</span>
                      <span style={{ fontSize: "0.75rem", color: typeColor[p.type], marginLeft: "0.5rem", fontWeight: 600 }}>
                        {typeLabel[p.type]} {p.type === "overdue" && `(${p.daysOverdue}d)`}
                      </span>
                    </div>
                    <span className="amount-remaining">{fmt(p.remaining)}</span>
                  </div>
                  <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "0.5rem" }}>
                    {formatItems(p.items, language, catalog)}
                  </div>
                  <div style={{ display: "flex", gap: "0.375rem" }}>
                    <a href={`tel:${p.customer.phone}`} className="btn btn-outline btn-sm">
                      <Phone size={14} /> {t("action.call")}
                    </a>
                    <button
                      onClick={() => handleWhatsApp(p.rentalId, p.customer.phone, p.whatsappUrl)}
                      className="btn btn-primary btn-sm"
                      disabled={p.sent || sendingWaId === p.rentalId}
                    >
                      <MessageCircle size={14} /> {p.sent ? "✅ Sent" : sendingWaId === p.rentalId ? "Opening..." : t("action.whatsapp")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick Alert Cards (always visible) */}
      {data?.alertRentals?.length > 0 && (
        <>
          <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.75rem" }}>⚠️ Needs Attention</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {data.alertRentals.map((a) => (
              <div key={a.rentalId} className="card" style={{ borderLeft: `3px solid ${a.status === "overdue" ? "#dc2626" : "#d97706"}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <span style={{ fontWeight: 600 }}>{a.customer?.name}</span>
                    <span className={`status-chip ${a.status === "overdue" ? "status-overdue" : "status-due-today"}`} style={{ marginLeft: "0.5rem" }}>
                      {a.status === "overdue" ? `${a.daysOverdue}d overdue` : "Due Today"}
                    </span>
                  </div>
                  <span className="amount-remaining">{fmt(a.remaining)}</span>
                </div>
                <div style={{ display: "flex", gap: "0.375rem", marginTop: "0.5rem" }}>
                  <a href={`tel:${a.customer?.phone}`} className="btn btn-outline btn-sm"><Phone size={14} /></a>
                  <button onClick={() => handleWhatsApp(a.rentalId, a.customer?.phone, a.whatsappUrl)} className="btn btn-outline btn-sm" disabled={sendingWaId === a.rentalId}>
                    <MessageCircle size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
