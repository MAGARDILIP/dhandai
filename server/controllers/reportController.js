import Rental from "../models/Rental.js"
import Customer from "../models/Customer.js"
import Settings from "../models/Settings.js"
import { getTotalPaid, DEFAULT_ITEMS, getItemName, buildRateMap, calcDays } from "../utils/calculations.js"
import { startOfMonth, endOfMonth, format } from "date-fns"
import PDFDocument from "pdfkit"
import { fileURLToPath } from "url"
import path from "path"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const FONT_DIR = path.join(__dirname, "..", "fonts")

/**
 * GET /api/reports/monthly?month=&year=
 * Monthly summary JSON report
 */
export async function getMonthlyReport(req, res, next) {
  try {
    const month = parseInt(req.query.month) || new Date().getMonth() + 1 // 1-indexed
    const year = parseInt(req.query.year) || new Date().getFullYear()

    // Create date range for the month
    const monthDate = new Date(year, month - 1, 1)
    const monthStart = startOfMonth(monthDate)
    const monthEnd = endOfMonth(monthDate)

    // All rentals created in this month
    const rentalsCreated = await Rental.find({
      createdAt: { $gte: monthStart, $lte: monthEnd },
    })
      .populate("customerId", "name phone")
      .lean()

    // All rentals returned in this month
    const rentalsReturned = await Rental.find({
      status: "returned",
      actualReturnDate: { $gte: monthStart, $lte: monthEnd },
    })
      .populate("customerId", "name phone")
      .lean()

    // All rentals that have payments this month
    const rentalsWithPayments = await Rental.find({
      "payments.date": { $gte: monthStart, $lte: monthEnd }
    }).lean()

    // Total earnings = sum of finalAmount for returned rentals this month
    const totalEarnings = rentalsReturned.reduce(
      (sum, r) => sum + (r.finalAmount || 0),
      0
    )

    // Total collected = sum of ALL payments made this month
    let totalCollected = 0
    for (const r of rentalsWithPayments) {
      for (const p of r.payments) {
        const pDate = new Date(p.date)
        if (pDate >= monthStart && pDate <= monthEnd) {
          totalCollected += p.amount
        }
      }
    }

    // Item breakdown
    const itemMap = {}
    const settings = await Settings.getSettings()

    for (const rental of rentalsReturned) {
      const customRates = rental.lockedRates && rental.lockedRates.length > 0 ? rental.lockedRates : settings.itemRates
      const rRateMap = buildRateMap(customRates)
      
      const accounted = {}
      for (const ret of rental.returnHistory || []) {
        const days = calcDays(rental.startDate, ret.date)
        for (const ri of ret.items) {
           const rev = ri.qty * days * (rRateMap[ri.itemId] || 0)
           if (!itemMap[ri.itemId]) itemMap[ri.itemId] = { itemId: ri.itemId, totalQty: 0, totalRevenue: 0 }
           itemMap[ri.itemId].totalQty += ri.qty
           itemMap[ri.itemId].totalRevenue += rev
           accounted[ri.itemId] = (accounted[ri.itemId] || 0) + ri.qty
        }
      }
      
      // Fallback for items returned globally but not in returnHistory
      for (const item of rental.items) {
        const remaining = item.qty - (accounted[item.itemId] || 0)
        if (remaining > 0) {
           const days = calcDays(rental.startDate, rental.actualReturnDate)
           const rev = remaining * days * (rRateMap[item.itemId] || 0)
           if (!itemMap[item.itemId]) itemMap[item.itemId] = { itemId: item.itemId, totalQty: 0, totalRevenue: 0 }
           itemMap[item.itemId].totalQty += remaining
           itemMap[item.itemId].totalRevenue += rev
        }
      }
    }

    const itemBreakdown = Object.values(itemMap).map((item) => ({
      ...item,
      totalRevenue: Math.round(item.totalRevenue),
    }))

    // Top customers by business volume
    const customerMap = {}
    for (const rental of [...rentalsCreated, ...rentalsReturned]) {
      const cust = rental.customerId
      if (!cust) continue
      const key = cust._id.toString()
      if (!customerMap[key]) {
        customerMap[key] = {
          name: cust.name,
          phone: cust.phone,
          totalBusiness: 0,
          totalPaid: 0,
        }
      }
    }

    // Use returned rentals for accurate figures
    for (const rental of rentalsReturned) {
      const key = rental.customerId._id.toString()
      if (customerMap[key]) {
        customerMap[key].totalBusiness += rental.finalAmount || 0
        customerMap[key].totalPaid += getTotalPaid(rental.payments)
      }
    }

    const topCustomers = Object.values(customerMap)
      .sort((a, b) => b.totalBusiness - a.totalBusiness)
      .slice(0, 10)

    // New customers this month
    const totalNewCustomers = await Customer.countDocuments({
      createdAt: { $gte: monthStart, $lte: monthEnd },
    })

    res.json({
      success: true,
      data: {
        month,
        year,
        totalRentals: rentalsCreated.length,
        totalReturned: rentalsReturned.length,
        totalEarnings,
        totalCollected,
        totalOutstanding: Math.max(0, totalEarnings - totalCollected),
        totalNewCustomers,
        itemBreakdown,
        topCustomers,
      },
    })
  } catch (error) {
    next(error)
  }
}


/**
 * GET /api/reports/monthly/pdf?month=&year=&lang=
 * Download monthly report as PDF with Devanagari support
 */
export async function getMonthlyPDF(req, res, next) {
  try {
    const month = parseInt(req.query.month) || new Date().getMonth() + 1
    const year = parseInt(req.query.year) || new Date().getFullYear()
    const lang = req.query.lang || "en"

    const monthDate = new Date(year, month - 1, 1)
    const monthStart = startOfMonth(monthDate)
    const monthEnd = endOfMonth(monthDate)

    // Fetch the same data as JSON report
    const rentalsReturned = await Rental.find({
      status: "returned",
      actualReturnDate: { $gte: monthStart, $lte: monthEnd },
    })
      .populate("customerId", "name phone")
      .lean()

    const rentalsCreated = await Rental.find({
      createdAt: { $gte: monthStart, $lte: monthEnd },
    })
      .populate("customerId", "name phone")
      .lean()

    const rentalsWithPayments = await Rental.find({
      "payments.date": { $gte: monthStart, $lte: monthEnd }
    }).lean()

    const totalEarnings = rentalsReturned.reduce((s, r) => s + (r.finalAmount || 0), 0)
    
    let totalCollected = 0
    for (const r of rentalsWithPayments) {
      for (const p of r.payments) {
        const pDate = new Date(p.date)
        if (pDate >= monthStart && pDate <= monthEnd) {
          totalCollected += p.amount
        }
      }
    }
    const totalOutstanding = Math.max(0, totalEarnings - totalCollected)

    // Item breakdown
    const itemMap = {}
    const settings = await Settings.getSettings()

    for (const rental of rentalsReturned) {
      const customRates = rental.lockedRates && rental.lockedRates.length > 0 ? rental.lockedRates : settings.itemRates
      const rRateMap = buildRateMap(customRates)
      
      const accounted = {}
      for (const ret of rental.returnHistory || []) {
        const days = calcDays(rental.startDate, ret.date)
        for (const ri of ret.items) {
           const rev = ri.qty * days * (rRateMap[ri.itemId] || 0)
           if (!itemMap[ri.itemId]) itemMap[ri.itemId] = { itemId: ri.itemId, totalQty: 0, totalRevenue: 0 }
           itemMap[ri.itemId].totalQty += ri.qty
           itemMap[ri.itemId].totalRevenue += rev
           accounted[ri.itemId] = (accounted[ri.itemId] || 0) + ri.qty
        }
      }
      
      // Fallback for items returned globally but not in returnHistory
      for (const item of rental.items) {
        const remaining = item.qty - (accounted[item.itemId] || 0)
        if (remaining > 0) {
           const days = calcDays(rental.startDate, rental.actualReturnDate)
           const rev = remaining * days * (rRateMap[item.itemId] || 0)
           if (!itemMap[item.itemId]) itemMap[item.itemId] = { itemId: item.itemId, totalQty: 0, totalRevenue: 0 }
           itemMap[item.itemId].totalQty += remaining
           itemMap[item.itemId].totalRevenue += rev
        }
      }
    }
    const itemBreakdown = Object.values(itemMap).map((i) => ({ ...i, totalRevenue: Math.round(i.totalRevenue) }))

    // Top customers
    const customerMap = {}
    for (const rental of rentalsReturned) {
      const key = rental.customerId?._id?.toString()
      if (!key) continue
      if (!customerMap[key]) {
        customerMap[key] = { name: rental.customerId.name, phone: rental.customerId.phone, totalBusiness: 0, totalPaid: 0 }
      }
      customerMap[key].totalBusiness += rental.finalAmount || 0
      customerMap[key].totalPaid += getTotalPaid(rental.payments)
    }
    const topCustomers = Object.values(customerMap).sort((a, b) => b.totalBusiness - a.totalBusiness).slice(0, 10)

    // Localized labels
    const labels = {
      en: {
        title: "Dhanadai Rental", subtitle: "Monthly Report",
        month: format(monthDate, "MMMM yyyy"),
        totalRentals: "Total Rentals", totalReturned: "Returned",
        earnings: "Total Earnings", collected: "Collected", outstanding: "Outstanding",
        itemBreakdown: "Item Breakdown", item: "Item", qty: "Qty", revenue: "Revenue",
        topCustomers: "Top Customers", name: "Name", phone: "Phone", business: "Business", paid: "Paid",
        generated: "Report generated on",
      },
      mr: {
        title: "धनदाई रेंटल", subtitle: "मासिक अहवाल",
        month: format(monthDate, "MMMM yyyy"),
        totalRentals: "एकूण भाडे", totalReturned: "परत केलेले",
        earnings: "एकूण उत्पन्न", collected: "वसूल", outstanding: "बाकी",
        itemBreakdown: "साहित्य तपशील", item: "साहित्य", qty: "संख्या", revenue: "उत्पन्न",
        topCustomers: "प्रमुख ग्राहक", name: "नाव", phone: "फोन", business: "व्यवसाय", paid: "भरलेले",
        generated: "अहवाल तयार केला",
      },
      hi: {
        title: "धनदाई रेंटल", subtitle: "मासिक रिपोर्ट",
        month: format(monthDate, "MMMM yyyy"),
        totalRentals: "कुल किराये", totalReturned: "वापस किये",
        earnings: "कुल आय", collected: "वसूली", outstanding: "बकाया",
        itemBreakdown: "सामान विवरण", item: "सामान", qty: "संख्या", revenue: "आय",
        topCustomers: "प्रमुख ग्राहक", name: "नाम", phone: "फोन", business: "व्यापार", paid: "भुगतान",
        generated: "रिपोर्ट तैयार की गई",
      },
    }
    const L = labels[lang] || labels.en

    // --- Build PDF ---
    const doc = new PDFDocument({ size: "A4", margin: 40 })

    // Register Devanagari fonts — ALWAYS use them since customer names are in Marathi/Hindi
    // Noto Sans Devanagari handles Latin characters too, so it works for all languages
    let fontMain = "Helvetica"
    let fontBold = "Helvetica-Bold"
    try {
      doc.registerFont("Deva", path.join(FONT_DIR, "NotoSansDevanagari-Regular.ttf"))
      doc.registerFont("DevaBold", path.join(FONT_DIR, "NotoSansDevanagari-Bold.ttf"))
      fontMain = "Deva"
      fontBold = "DevaBold"
    } catch {
      // Fallback: use built-in Helvetica if fonts missing
    }

    // Set headers
    const filename = `dhanadai_report_${year}_${String(month).padStart(2, "0")}.pdf`
    res.setHeader("Content-Type", "application/pdf")
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`)
    doc.pipe(res)

    const pageWidth = doc.page.width - 80 // 40 margin each side
    const fmtR = (n) => `Rs. ${(n || 0).toLocaleString("en-IN")}`

    // ── Header ──
    doc.font(fontBold).fontSize(22).text(L.title, { align: "center" })
    doc.font(fontMain).fontSize(14).text(`${L.subtitle} — ${L.month}`, { align: "center" })
    doc.moveDown(0.5)
    doc.strokeColor("#e5e7eb").lineWidth(1).moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).stroke()
    doc.moveDown(0.75)

    // ── Summary Cards ──
    const summaryY = doc.y
    const cardW = (pageWidth - 15) / 4
    const summaryData = [
      { label: L.totalRentals, value: String(rentalsCreated.length) },
      { label: L.earnings, value: fmtR(totalEarnings) },
      { label: L.collected, value: fmtR(totalCollected) },
      { label: L.outstanding, value: fmtR(totalOutstanding) },
    ]

    summaryData.forEach((card, i) => {
      const x = 40 + i * (cardW + 5)
      doc.save()
      doc.roundedRect(x, summaryY, cardW, 50, 4).fillAndStroke("#f9fafb", "#e5e7eb")
      doc.fill("#111827").font(fontBold).fontSize(14).text(card.value, x + 5, summaryY + 8, { width: cardW - 10, align: "center" })
      doc.fill("#6b7280").font(fontMain).fontSize(8).text(card.label, x + 5, summaryY + 30, { width: cardW - 10, align: "center" })
      doc.restore()
    })
    doc.y = summaryY + 65

    // ── Item Breakdown Table ──
    if (itemBreakdown.length > 0) {
      doc.font(fontBold).fontSize(13).fill("#111827").text(L.itemBreakdown)
      doc.moveDown(0.3)

      const colWidths = [pageWidth * 0.5, pageWidth * 0.2, pageWidth * 0.3]
      const tableX = 40

      // Table header
      const headerY = doc.y
      doc.rect(tableX, headerY, pageWidth, 22).fill("#f3f4f6")
      doc.fill("#374151").font(fontBold).fontSize(9)
      doc.text(L.item, tableX + 8, headerY + 6, { width: colWidths[0] })
      doc.text(L.qty, tableX + colWidths[0], headerY + 6, { width: colWidths[1], align: "center" })
      doc.text(L.revenue, tableX + colWidths[0] + colWidths[1], headerY + 6, { width: colWidths[2], align: "right" })
      doc.y = headerY + 22

      // Table rows
      itemBreakdown.forEach((item, i) => {
        const rowY = doc.y
        // Try catalog first, then DEFAULT_ITEMS
        const catItem = settings.itemCatalog?.find((c) => c.itemId === item.itemId)
        const itemDef = DEFAULT_ITEMS.find((d) => d.id === item.itemId)
        let name = item.itemId
        if (catItem) {
          name = lang === "mr" ? (catItem.nameMr || catItem.nameEn) : lang === "hi" ? (catItem.nameHi || catItem.nameEn) : catItem.nameEn
        } else if (itemDef) {
          name = getItemName(itemDef, lang)
        }

        if (i % 2 === 1) doc.rect(tableX, rowY, pageWidth, 20).fill("#f9fafb")
        doc.fill("#111827").font(fontMain).fontSize(9)
        doc.text(name, tableX + 8, rowY + 5, { width: colWidths[0] })
        doc.text(String(item.totalQty), tableX + colWidths[0], rowY + 5, { width: colWidths[1], align: "center" })
        doc.text(fmtR(item.totalRevenue), tableX + colWidths[0] + colWidths[1], rowY + 5, { width: colWidths[2], align: "right" })
        doc.y = rowY + 20
      })
      doc.moveDown(0.5)
    }

    // ── Top Customers Table ──
    if (topCustomers.length > 0) {
      doc.font(fontBold).fontSize(13).fill("#111827").text(L.topCustomers)
      doc.moveDown(0.3)

      const colWidths = [pageWidth * 0.3, pageWidth * 0.2, pageWidth * 0.25, pageWidth * 0.25]
      const tableX = 40

      // Table header
      const headerY = doc.y
      doc.rect(tableX, headerY, pageWidth, 22).fill("#f3f4f6")
      doc.fill("#374151").font(fontBold).fontSize(9)
      doc.text(L.name, tableX + 8, headerY + 6, { width: colWidths[0] })
      doc.text(L.phone, tableX + colWidths[0], headerY + 6, { width: colWidths[1] })
      doc.text(L.business, tableX + colWidths[0] + colWidths[1], headerY + 6, { width: colWidths[2], align: "right" })
      doc.text(L.paid, tableX + colWidths[0] + colWidths[1] + colWidths[2], headerY + 6, { width: colWidths[3], align: "right" })
      doc.y = headerY + 22

      // Table rows
      topCustomers.forEach((c, i) => {
        const rowY = doc.y
        if (i % 2 === 1) doc.rect(tableX, rowY, pageWidth, 20).fill("#f9fafb")
        doc.fill("#111827").font(fontMain).fontSize(9)
        doc.text(c.name, tableX + 8, rowY + 5, { width: colWidths[0] })
        doc.text(c.phone, tableX + colWidths[0], rowY + 5, { width: colWidths[1] })
        doc.text(fmtR(c.totalBusiness), tableX + colWidths[0] + colWidths[1], rowY + 5, { width: colWidths[2], align: "right" })
        doc.text(fmtR(c.totalPaid), tableX + colWidths[0] + colWidths[1] + colWidths[2], rowY + 5, { width: colWidths[3], align: "right" })
        doc.y = rowY + 20
      })
      doc.moveDown(0.5)
    }

    // ── Footer ──
    doc.strokeColor("#e5e7eb").lineWidth(0.5).moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).stroke()
    doc.moveDown(0.3)
    doc.fill("#9ca3af").font(fontMain).fontSize(8).text(
      `${L.generated} ${format(new Date(), "dd/MM/yyyy HH:mm")}`,
      { align: "center" }
    )

    doc.end()
  } catch (error) {
    next(error)
  }
}
