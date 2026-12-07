import { useState } from "react"
import { Printer, Share2, X, Check } from "lucide-react"
import { getItemName, formatINR } from "../utils/items"

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export default function LedgerSheet({ rental, onClose, language, catalog }) {
  const [sharedOk, setSharedOk] = useState(false)

  const getRate = (itemId) => {
    if (rental.lockedRates) {
      const locked = rental.lockedRates.find(lr => lr.itemId === itemId)
      if (locked) return locked.rate
    }
    return 0
  }

  // Build timeline events
  const events = []

  // 1. Rental Creation
  events.push({
    type: "create",
    date: new Date(rental.startDate),
    title: "Rental Created",
    items: rental.items,
    amount: rental.estimatedAmount, // we just show initial estimate
  })

  // 2. Payments
  if (rental.payments && rental.payments.length > 0) {
    rental.payments.forEach(p => {
      events.push({
        type: "payment",
        date: new Date(p.date),
        title: "Payment Received",
        amount: p.amount,
        note: p.note
      })
    })
  }

  // 3. Return History
  if (rental.returnHistory && rental.returnHistory.length > 0) {
    rental.returnHistory.forEach(ret => {
      // Calculate incurred cost for this batch
      let batchCost = 0
      const daysKept = Math.max(1, Math.ceil((new Date(ret.date) - new Date(rental.startDate)) / 86400000))
      
      const itemsInfo = ret.items.map(ri => {
        const rate = getRate(ri.itemId)
        const cost = ri.qty * daysKept * rate
        batchCost += cost
        return { ...ri, daysKept, cost }
      })

      events.push({
        type: "return",
        date: new Date(ret.date),
        title: rental.status === "returned" && ret.date === rental.actualReturnDate ? "Final Return" : "Partial Return",
        items: itemsInfo,
        batchCost
      })
    })
  }
  
  // 4. Items Still Out (for active/partial rentals)
  if (rental.status !== "returned") {
    const accounted = {}
    if (rental.returnHistory) {
      rental.returnHistory.forEach(ret => {
        ret.items.forEach(ri => {
          accounted[ri.itemId] = (accounted[ri.itemId] || 0) + ri.qty
        })
      })
    }
    
    const stillOut = []
    let stillOutCost = 0
    rental.items.forEach(item => {
      const remaining = item.qty - (accounted[item.itemId] || 0)
      if (remaining > 0) {
        const itemExpected = Math.max(1, Math.ceil((new Date(item.expectedReturnDate) - new Date(rental.startDate)) / 86400000))
        const actualDays = Math.max(1, Math.ceil((new Date() - new Date(rental.startDate)) / 86400000))
        const daysToCharge = Math.max(itemExpected, actualDays)
        const cost = remaining * daysToCharge * getRate(item.itemId)
        stillOutCost += cost
        stillOut.push({ itemId: item.itemId, qty: remaining, daysKept: daysToCharge, cost })
      }
    })
    
    if (stillOut.length > 0) {
      events.push({
        type: "still_out",
        date: new Date(),
        title: "Items Still Rented (Live Estimate)",
        items: stillOut,
        batchCost: stillOutCost
      })
    }
  }

  // Sort events chronologically
  events.sort((a, b) => a.date - b.date)

  const formatDate = (d) =>
    new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })

  const printLedger = () => {
    const eventsHtml = events
      .map((ev) => {
        let details = ""
        if (ev.type === "create") {
          const rows = ev.items
            .map(
              (item) =>
                `<div>• ${item.qty}x ${escapeHtml(getItemName(item.itemId, language, catalog))} (Due: ${escapeHtml(new Date(item.expectedReturnDate).toLocaleDateString("en-IN"))})</div>`
            )
            .join("")
          details = `<div class="box">${rows}<div class="bold">Original Estimate: ${escapeHtml(formatINR(ev.amount))}</div></div>`
        } else if (ev.type === "payment") {
          details = `<div class="paid">+${escapeHtml(formatINR(ev.amount))}${ev.note ? ` <span>(${escapeHtml(ev.note)})</span>` : ""}</div>`
        } else if (ev.type === "return" || ev.type === "still_out") {
          const rows = ev.items
            .map(
              (item) =>
                `<div class="row"><span>• ${item.qty}x ${escapeHtml(getItemName(item.itemId, language, catalog))} (Kept ${item.daysKept} days)</span><span>${escapeHtml(formatINR(item.cost))}</span></div>`
            )
            .join("")
          details = `<div class="box">${rows}<div class="sub-total">Rent Incurred: ${escapeHtml(formatINR(ev.batchCost))}</div></div>`
        }
        return `
          <div class="event">
            <div class="date">${escapeHtml(formatDate(ev.date))}</div>
            <div class="title">${escapeHtml(ev.title)}</div>
            ${details}
          </div>`
      })
      .join("")

    const receiptHtml = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Ledger - ${escapeHtml(rental.customerId?.name || "Customer")}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 20px; line-height: 1.4; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 16px; }
    .header h2 { margin: 0 0 4px; font-size: 20px; }
    .muted { color: #64748b; font-size: 13px; }
    .event { border-left: 2px solid #cbd5e1; padding-left: 12px; margin-bottom: 14px; page-break-inside: avoid; }
    .date { font-size: 12px; color: #64748b; font-weight: 600; }
    .title { font-weight: 700; font-size: 15px; margin: 2px 0 4px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; font-size: 13px; }
    .row { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 3px; }
    .sub-total { border-top: 1px dashed #cbd5e1; margin-top: 6px; padding-top: 4px; text-align: right; font-weight: 700; }
    .paid { color: #16a34a; font-weight: 700; font-size: 14px; }
    .bold { font-weight: 600; margin-top: 4px; }
    .summary { margin-top: 20px; padding: 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; page-break-inside: avoid; }
    .summary h3 { margin: 0 0 10px; font-size: 15px; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; }
    .summary-total { border-top: 1px solid #cbd5e1; margin-top: 8px; padding-top: 8px; font-weight: 700; font-size: 16px; }
    .danger { color: #dc2626; }
    .print-bar { margin-bottom: 16px; text-align: right; }
    .print-bar button { padding: 8px 16px; background: #166534; color: #fff; border: none; border-radius: 6px; font-size: 14px; font-weight: 600; cursor: pointer; }
    @media print { .print-bar { display: none; } body { margin: 10px; } }
  </style>
</head>
<body>
  <div class="print-bar"><button onclick="window.print()">Print / Save PDF</button></div>
  <div class="header">
    <div>
      <h2>धनदाई रेंटल — Ledger</h2>
      <div><strong>${escapeHtml(rental.customerId?.name || "")}</strong></div>
      <div class="muted">${escapeHtml(rental.customerId?.phone || "")}</div>
    </div>
    <div class="muted">${escapeHtml(formatDate(new Date()))}</div>
  </div>
  ${eventsHtml}
  <div class="summary">
    <h3>Billing Summary</h3>
    <div class="row"><span class="muted">Original Estimate</span><span>${escapeHtml(formatINR(rental.estimatedAmount))}</span></div>
    <div class="row"><span class="muted">Actual Rent Incurred</span><span class="bold">${escapeHtml(formatINR(actualIncurred))}</span></div>
    <div class="row"><span class="muted">Total Paid</span><span class="paid">${escapeHtml(formatINR(totalPaid))}</span></div>
    <div class="row summary-total">
      <span>${remaining > 0 ? "Remaining Balance" : "Refund / Overpaid"}</span>
      <span class="${remaining > 0 ? "danger" : ""}">${escapeHtml(formatINR(remaining))}</span>
    </div>
  </div>
</body>
</html>`

    // Opening a dedicated tab breaks out of Android standalone PWA shell where window.print() is often a no-op
    const printWin = window.open("", "_blank")
    if (printWin) {
      printWin.document.open()
      printWin.document.write(receiptHtml)
      printWin.document.close()
      setTimeout(() => {
        try {
          printWin.focus()
          printWin.print()
        } catch {
          // User can tap the in-page Print / Save PDF button if auto-print is blocked
        }
      }, 250)
      return
    }

    // Fallback to in-page print if popup was blocked
    window.print()
  }

  // Calculate totals
  const actualIncurred = events.filter(e => e.type === "return" || e.type === "still_out").reduce((s, e) => s + (e.batchCost || 0), 0)
  const totalPaid = rental.totalPaid || (rental.payments || []).reduce((s, p) => s + p.amount, 0)
  const remaining = Math.max(0, actualIncurred - totalPaid)

  const shareLedger = async () => {
    const lines = [
      `धनदाई रेंटल — Ledger`,
      `Customer: ${rental.customerId?.name || ""} (${rental.customerId?.phone || ""})`,
      `---`,
      ...events.map((ev) => {
        if (ev.type === "payment") {
          return `${formatDate(ev.date)}: Paid +${formatINR(ev.amount)}${ev.note ? ` (${ev.note})` : ""}`
        }
        if (ev.type === "return" || ev.type === "still_out") {
          const itemStr = ev.items
            .map((i) => `${i.qty}x ${getItemName(i.itemId, language, catalog)} (${i.daysKept}d) = ${formatINR(i.cost)}`)
            .join(", ")
          return `${formatDate(ev.date)} [${ev.title}]: ${itemStr} | Rent: ${formatINR(ev.batchCost)}`
        }
        return `${formatDate(ev.date)}: ${ev.title} (Est: ${formatINR(ev.amount)})`
      }),
      `---`,
      `Actual Rent Incurred: ${formatINR(actualIncurred)}`,
      `Total Paid: ${formatINR(totalPaid)}`,
      `${remaining > 0 ? "Remaining Balance" : "Overpaid"}: ${formatINR(remaining)}`,
    ].join("\n")

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Ledger - ${rental.customerId?.name || "Customer"}`,
          text: lines,
        })
        return
      } catch {
        // Ignore user cancellation or share unsupported fallback
      }
    }

    try {
      await navigator.clipboard.writeText(lines)
      setSharedOk(true)
      setTimeout(() => setSharedOk(false), 2000)
    } catch {
      // Fallback: open printable view
      printLedger()
    }
  }

  return (
    <>
      <div className="sheet-overlay" onClick={onClose} />
      <div className="sheet-content ledger-sheet" style={{ height: "90vh", display: "flex", flexDirection: "column" }}>
        <div className="sheet-handle" />
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <div>
            <h3 style={{ fontWeight: 700 }}>Ledger: {rental.customerId?.name}</h3>
            <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>{rental.customerId?.phone}</div>
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button className="btn btn-outline" style={{ padding: "0.5rem" }} onClick={shareLedger} title="Share / Copy Ledger">
              {sharedOk ? <Check size={18} color="var(--color-success)" /> : <Share2 size={18} />}
            </button>
            <button className="btn btn-outline" style={{ padding: "0.5rem" }} onClick={printLedger} title="Print / Save PDF">
              <Printer size={18} />
            </button>
            <button className="btn btn-outline" style={{ padding: "0.5rem", border: "none" }} onClick={onClose}>
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="ledger-scroll" style={{ overflowY: "auto", flex: 1, paddingBottom: "1rem" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {events.map((ev, i) => (
              <div key={i} style={{ borderLeft: "2px solid var(--color-border)", paddingLeft: "1rem", position: "relative" }}>
                <div style={{ position: "absolute", left: "-5px", top: 0, width: "8px", height: "8px", borderRadius: "50%", background: ev.type === "payment" ? "var(--color-success)" : ev.type === "create" ? "var(--color-primary)" : "var(--color-text)", marginTop: "0.3rem" }} />
                
                <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", fontWeight: 600, marginBottom: "0.25rem" }}>
                  {ev.date.toLocaleDateString("en-IN", { day: '2-digit', month: 'short', year: 'numeric' })}
                </div>
                
                <div style={{ fontWeight: 700, fontSize: "0.9375rem", color: ev.type === "payment" ? "var(--color-success)" : "inherit" }}>
                  {ev.title}
                </div>

                {ev.type === "create" && (
                  <div style={{ marginTop: "0.5rem", fontSize: "0.8125rem", color: "var(--color-text-muted)", background: "var(--color-surface)", padding: "0.5rem", borderRadius: "0.25rem" }}>
                    {ev.items.map(item => (
                      <div key={item.itemId}>• {item.qty}x {getItemName(item.itemId, language, catalog)} (Due: {new Date(item.expectedReturnDate).toLocaleDateString("en-IN")})</div>
                    ))}
                    <div style={{ marginTop: "0.25rem", fontWeight: 600, color: "var(--color-text)" }}>Original Estimate: {formatINR(ev.amount)}</div>
                  </div>
                )}

                {ev.type === "payment" && (
                  <div style={{ marginTop: "0.25rem", fontSize: "0.875rem", fontWeight: 600, color: "var(--color-success)" }}>
                    +{formatINR(ev.amount)} {ev.note && <span style={{ color: "var(--color-text-muted)", fontSize: "0.8125rem", fontWeight: 400 }}>({ev.note})</span>}
                  </div>
                )}

                {(ev.type === "return" || ev.type === "still_out") && (
                  <div style={{ marginTop: "0.5rem", fontSize: "0.8125rem", background: "var(--color-surface)", padding: "0.5rem", borderRadius: "0.25rem" }}>
                    {ev.items.map(item => (
                      <div key={item.itemId} style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.25rem" }}>
                        <span>• {item.qty}x {getItemName(item.itemId, language, catalog)} (Kept {item.daysKept} days)</span>
                        <span style={{ fontWeight: 500 }}>{formatINR(item.cost)}</span>
                      </div>
                    ))}
                    <div style={{ borderTop: "1px dashed var(--color-border)", marginTop: "0.25rem", paddingTop: "0.25rem", textAlign: "right", fontWeight: 600 }}>
                      Rent Incurred: {formatINR(ev.batchCost)}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Billing Summary */}
          <div style={{ marginTop: "2rem", padding: "1rem", background: "var(--color-surface)", borderRadius: "0.5rem", border: "1px solid var(--color-border)" }}>
            <h4 style={{ fontWeight: 700, marginBottom: "0.75rem", borderBottom: "1px solid var(--color-border)", paddingBottom: "0.5rem" }}>Billing Summary</h4>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem", fontSize: "0.875rem" }}>
              <span style={{ color: "var(--color-text-muted)" }}>Original Estimate</span>
              <span>{formatINR(rental.estimatedAmount)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem", fontSize: "0.875rem" }}>
              <span style={{ color: "var(--color-text-muted)" }}>Actual Rent Incurred</span>
              <span style={{ fontWeight: 600 }}>{formatINR(actualIncurred)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem", fontSize: "0.875rem" }}>
              <span style={{ color: "var(--color-text-muted)" }}>Total Paid</span>
              <span style={{ fontWeight: 600, color: "var(--color-success)" }}>{formatINR(totalPaid)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.75rem", paddingTop: "0.75rem", borderTop: "1px solid var(--color-border)", fontSize: "1rem", fontWeight: 700 }}>
              <span>{remaining > 0 ? "Remaining Balance" : "Refund / Overpaid"}</span>
              <span style={{ color: remaining > 0 ? "var(--color-danger)" : "var(--color-text)" }}>{formatINR(remaining)}</span>
            </div>
          </div>
        </div>
        
        {/* CSS for in-page print fallback */}
        <style dangerouslySetInnerHTML={{__html: `
          @media print {
            body, html, #root { height: auto !important; overflow: visible !important; background: white !important; display: block !important; }
            body * { visibility: hidden; }
            .ledger-sheet, .ledger-sheet * { visibility: visible; }
            .ledger-sheet { 
              position: fixed !important; 
              left: 0 !important; 
              top: 0 !important; 
              bottom: auto !important;
              width: 100% !important; 
              height: auto !important; 
              max-height: none !important;
              overflow: visible !important;
              background: white !important;
              box-shadow: none !important;
              transform: none !important;
              animation: none !important;
              border-radius: 0 !important;
            }
            .ledger-scroll {
              overflow: visible !important;
              height: auto !important;
              max-height: none !important;
            }
            .btn, .sheet-handle, .sheet-overlay { display: none !important; }
            
            /* Ensure page breaks inside ledger items are avoided if possible */
            .ledger-scroll > div > div { page-break-inside: avoid; }
          }
        `}} />
      </div>
    </>
  )
}
