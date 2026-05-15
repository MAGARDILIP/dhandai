import { useState, useEffect } from "react"
import { useLanguage } from "../context/LanguageContext"
import { getMonthlyReport, downloadMonthlyPDF } from "../api/reportApi"
import { getItemName, formatINR } from "../utils/items"
import { getSettings } from "../api/settingsApi"
import { Download, TrendingUp, Users, Package, IndianRupee, FileText } from "lucide-react"

export default function ReportsScreen() {
  const { t, language } = useLanguage()
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState("")
  const [error, setError] = useState("")
  const [catalog, setCatalog] = useState([])

  useEffect(() => {
    getSettings().then((res) => {
      const data = res.data.data
      if (data.itemCatalog) setCatalog(data.itemCatalog)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true)
    getMonthlyReport(month, year)
      .then((res) => setData(res.data.data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [month, year])

  const fmt = formatINR

  const handleDownloadPDF = async () => {
    setDownloading("pdf")
    setError("")
    try {
      const res = await downloadMonthlyPDF(month, year, language)
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }))
      const a = document.createElement("a")
      a.href = url
      a.download = `dhanadai_report_${year}_${String(month).padStart(2, "0")}.pdf`
      a.click()
      window.URL.revokeObjectURL(url)
    } catch { setError(t("error.network") || "Download failed") }
    setDownloading("")
  }

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

  return (
    <div className="page-container animate-fade-in">
      <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "1rem" }}>{t("report.title")}</h2>

      {/* Month/Year Selector */}
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.25rem" }}>
        <select className="input" value={month} onChange={(e) => setMonth(parseInt(e.target.value))} style={{ flex: 1 }}>
          {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
        </select>
        <select className="input" value={year} onChange={(e) => setYear(parseInt(e.target.value))} style={{ flex: 1 }}>
          {[2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {loading ? <div className="spinner-center"><div className="spinner" /></div> : data ? (
        <>
          {/* Summary Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", marginBottom: "1.25rem" }}>
            {[
              { icon: Package, label: t("report.rentals") || "Rentals", value: data.totalRentals, color: "var(--color-info)" },
              { icon: TrendingUp, label: t("report.earnings") || "Earnings", value: fmt(data.totalEarnings), color: "var(--color-success)" },
              { icon: IndianRupee, label: t("report.collected") || "Collected", value: fmt(data.totalCollected), color: "var(--color-primary)" },
              { icon: IndianRupee, label: t("report.outstanding") || "Outstanding", value: fmt(data.totalOutstanding), color: "var(--color-danger)" },
            ].map((c) => (
              <div key={c.label} className="card" style={{ textAlign: "center", padding: "0.875rem" }}>
                <c.icon size={20} color={c.color} style={{ margin: "0 auto 0.375rem" }} />
                <div style={{ fontSize: "1.125rem", fontWeight: 700, color: c.color }}>{c.value}</div>
                <div style={{ fontSize: "0.6875rem", color: "var(--color-text-muted)" }}>{c.label}</div>
              </div>
            ))}
          </div>

          {/* Item Breakdown */}
          {data.itemBreakdown?.length > 0 && (
            <div style={{ marginBottom: "1.25rem" }}>
              <h3 style={{ fontSize: "0.9375rem", fontWeight: 700, marginBottom: "0.5rem" }}>{t("report.itemBreakdown") || "Item Breakdown"}</h3>
              <div className="card" style={{ padding: "0" }}>
                {data.itemBreakdown.map((item, i) => (
                  <div key={item.itemId} style={{
                    display: "flex", justifyContent: "space-between", padding: "0.625rem 1rem",
                    borderBottom: i < data.itemBreakdown.length - 1 ? "1px solid var(--color-border)" : "none",
                    fontSize: "0.875rem",
                  }}>
                    <span>{getItemName(item.itemId, language, catalog)} <span style={{ color: "var(--color-text-muted)" }}>×{item.totalQty}</span></span>
                    <span style={{ fontWeight: 600 }}>{fmt(item.totalRevenue)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top Customers */}
          {data.topCustomers?.length > 0 && (
            <div style={{ marginBottom: "1.25rem" }}>
              <h3 style={{ fontSize: "0.9375rem", fontWeight: 700, marginBottom: "0.5rem" }}>{t("report.topCustomers") || "Top Customers"}</h3>
              <div className="card" style={{ padding: "0" }}>
                {data.topCustomers.map((c, i) => (
                  <div key={i} style={{
                    display: "flex", justifyContent: "space-between", padding: "0.625rem 1rem",
                    borderBottom: i < data.topCustomers.length - 1 ? "1px solid var(--color-border)" : "none",
                    fontSize: "0.875rem",
                  }}>
                    <div>
                      <span style={{ fontWeight: 600 }}>{c.name}</span>
                      <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{c.phone}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontWeight: 600 }}>{fmt(c.totalBusiness)}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--color-success)" }}>{t("customer.totalPaid")}: {fmt(c.totalPaid)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Error */}
          {error && <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "0.75rem", textAlign: "center" }}>{error}</p>}

          {/* Download Buttons */}
          <button className="btn btn-primary" style={{ width: "100%", marginBottom: "0.5rem" }} onClick={handleDownloadPDF} disabled={!!downloading}>
            <FileText size={16} />
            {downloading === "pdf" ? "..." : t("report.downloadPdf") || "Download PDF"}
          </button>

        </>
      ) : (
        <div className="card" style={{ textAlign: "center", padding: "2rem", color: "var(--color-text-muted)" }}>{t("report.noData") || "No data for this month"}</div>
      )}
    </div>
  )
}
