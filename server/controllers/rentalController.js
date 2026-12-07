import Rental from "../models/Rental.js"
import Customer from "../models/Customer.js"
import Settings from "../models/Settings.js"
import {
  calcEstimatedRent,
  calcFinalRent,
  calcPartialReturnAmount,
  getTotalPaid,
  getRemaining,
  buildRateMap,
  calcDays,
  resolveItemName,
} from "../utils/calculations.js"
import { getDaysLeft, getRentalStatus, getRentalDaysLeft } from "../utils/dateUtils.js"
import { buildRentalWhatsApp } from "../utils/whatsapp.js"
import { registerPdfFonts } from "../utils/pdfFonts.js"
import { startOfMonth, endOfMonth, format } from "date-fns"
import PDFDocument from "pdfkit"

/**
 * GET /api/rentals
 * All active rentals with customer info. Optional ?status= filter.
 */
export async function getAllRentals(req, res, next) {
  try {
    const filter = { status: { $in: ["active", "partial"] } }

    const [rentals, settings] = await Promise.all([
      Rental.find(filter)
        .populate("customerId", "name phone")
        .sort({ expectedReturnDate: 1 })
        .lean(),
      Settings.getSettings(),
    ])
    const catalog = settings.itemCatalog || []

    // Enrich with computed status
    const enriched = rentals.map((rental) => ({
      ...rental,
      computedStatus: getRentalStatus(rental),
      daysLeft: getRentalDaysLeft(rental),
      totalPaid: getTotalPaid(rental.payments),
      remaining: getRemaining(
        rental.finalAmount || rental.estimatedAmount,
        rental.payments
      ),
      whatsappUrl: buildRentalWhatsApp(rental, catalog).url,
    }))

    // If status query param, filter by computed status
    if (req.query.status) {
      const filtered = enriched.filter(
        (r) => r.computedStatus === req.query.status
      )
      return res.json({ success: true, data: filtered })
    }

    res.json({ success: true, data: enriched })
  } catch (error) {
    next(error)
  }
}

/**
 * GET /api/rentals/dashboard
 * Summary stats + alert rentals for the dashboard
 */
export async function getDashboard(req, res, next) {
  try {
    const [activeRentals, settings] = await Promise.all([
      Rental.find({ status: { $in: ["active", "partial"] } })
        .populate("customerId", "name phone")
        .lean(),
      Settings.getSettings(),
    ])
    const catalog = settings.itemCatalog || []

    let overdue = 0
    let dueToday = 0
    let dueTomorrow = 0
    let active = activeRentals.length
    const alertRentals = []

    for (const rental of activeRentals) {
      const status = getRentalStatus(rental)
      const daysLeft = getRentalDaysLeft(rental)
      const remaining = getRemaining(
        rental.finalAmount || rental.estimatedAmount,
        rental.payments
      )

      if (status === "overdue") {
        overdue++
        alertRentals.push({
          rentalId: rental._id,
          customer: rental.customerId,
          items: rental.items,
          daysOverdue: Math.abs(daysLeft),
          remaining,
          status,
          whatsappUrl: buildRentalWhatsApp(rental, catalog).url,
        })
      } else if (status === "due_today") {
        dueToday++
        alertRentals.push({
          rentalId: rental._id,
          customer: rental.customerId,
          items: rental.items,
          daysOverdue: 0,
          remaining,
          status,
          whatsappUrl: buildRentalWhatsApp(rental, catalog).url,
        })
      } else if (status === "due_tomorrow") {
        dueTomorrow++
      }
    }

    // Monthly stats — current month
    const now = new Date()
    const monthStart = startOfMonth(now)
    const monthEnd = endOfMonth(now)

    const monthlyRentalsCount = await Rental.countDocuments({
      createdAt: { $gte: monthStart, $lte: monthEnd },
    })

    // Calculate true cash flow (all payments made this month)
    const rentalsWithRecentPayments = await Rental.find({
      "payments.date": { $gte: monthStart, $lte: monthEnd }
    }).lean()

    let monthlyEarnings = 0
    for (const r of rentalsWithRecentPayments) {
      for (const p of r.payments) {
        const pDate = new Date(p.date)
        if (pDate >= monthStart && pDate <= monthEnd) {
          monthlyEarnings += p.amount
        }
      }
    }

    const totalOutstanding = activeRentals.reduce((sum, r) => {
      return (
        sum +
        getRemaining(
          r.finalAmount || r.estimatedAmount,
          r.payments
        )
      )
    }, 0)

    // Sort alerts: overdue first (most overdue at top), then due_today
    alertRentals.sort((a, b) => b.daysOverdue - a.daysOverdue)

    res.json({
      success: true,
      data: {
        overdue,
        dueToday,
        dueTomorrow,
        active,
        monthlyEarnings,
        monthlyRentals: monthlyRentalsCount,
        totalOutstanding,
        alertRentals,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * GET /api/rentals/history
 * Returned rentals with optional filters: ?customerId=&from=&to=
 */
export async function getHistory(req, res, next) {
  try {
    const filter = { status: "returned" }

    if (req.query.customerId) {
      filter.customerId = req.query.customerId
    }

    if (req.query.from || req.query.to) {
      filter.actualReturnDate = {}
      if (req.query.from) filter.actualReturnDate.$gte = new Date(req.query.from)
      if (req.query.to) filter.actualReturnDate.$lte = new Date(req.query.to)
    }

    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 20
    const skip = (page - 1) * limit

    const [rentals, total] = await Promise.all([
      Rental.find(filter)
        .populate("customerId", "name phone")
        .sort({ actualReturnDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Rental.countDocuments(filter),
    ])

    const enriched = rentals.map((rental) => ({
      ...rental,
      totalPaid: getTotalPaid(rental.payments),
      remaining: getRemaining(
        rental.finalAmount || rental.estimatedAmount,
        rental.payments
      ),
    }))

    res.json({
      success: true,
      data: enriched,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * GET /api/rentals/:id
 * Single rental detail
 */
export async function getRentalById(req, res, next) {
  try {
    const rental = await Rental.findById(req.params.id)
      .populate("customerId", "name phone")
      .lean()

    if (!rental) {
      return res.status(404).json({
        success: false,
        message: "Rental not found",
      })
    }

    res.json({
      success: true,
      data: {
        ...rental,
        computedStatus: getRentalStatus(rental),
        daysLeft: getDaysLeft(rental.expectedReturnDate),
        totalPaid: getTotalPaid(rental.payments),
        remaining: getRemaining(
          rental.finalAmount || rental.estimatedAmount,
          rental.payments
        ),
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * POST /api/rentals
 * Create a new rental
 */
export async function createRental(req, res, next) {
  try {
    const { customerId, items, startDate, expectedReturnDate, advancePayment, notes } =
      req.body

    // Validate customer exists
    const customer = await Customer.findById(customerId)
    if (!customer) {
      return res.status(400).json({
        success: false,
        message: "Customer not found",
        field: "customerId",
      })
    }

    // Validate dates
    if (new Date(expectedReturnDate) <= new Date(startDate)) {
      return res.status(400).json({
        success: false,
        message: "Return date must be after start date",
      })
    }

    // Validate at least one item
    if (!items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one item is required",
      })
    }

    // Add expectedReturnDate to each item
    const itemsWithDates = items.map((item) => ({
      ...item,
      expectedReturnDate: item.expectedReturnDate
        ? new Date(item.expectedReturnDate)
        : new Date(expectedReturnDate),
    }))

    // Get custom rates from settings
    const settings = await Settings.getSettings()
    const estimatedAmount = calcEstimatedRent(
      itemsWithDates,
      startDate,
      null, // No forced actual date
      settings.itemRates
    )

    // Build rental
    const rentalData = {
      customerId,
      items: itemsWithDates,
      lockedRates: settings.itemRates || [],
      startDate,
      expectedReturnDate,
      estimatedAmount,
      advancePayment: advancePayment || 0,
      payments: [],
      notes: notes || "",
      status: "active",
    }

    // If advance payment, add it as first payment entry
    if (advancePayment && advancePayment > 0) {
      rentalData.payments.push({
        amount: advancePayment,
        date: new Date(startDate),
        note: "Advance payment",
      })
    }

    const rental = await Rental.create(rentalData)

    const populated = await Rental.findById(rental._id)
      .populate("customerId", "name phone")
      .lean()

    res.status(201).json({
      success: true,
      data: populated,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * PUT /api/rentals/:id/extend
 * Extend return date and recalculate estimate
 */
export async function extendRental(req, res, next) {
  try {
    const { newReturnDate, itemExtensions } = req.body
    const rental = await Rental.findById(req.params.id)

    if (!rental) {
      return res.status(404).json({
        success: false,
        message: "Rental not found",
      })
    }

    if (rental.status === "returned") {
      return res.status(400).json({
        success: false,
        message: "Cannot extend a returned rental",
      })
    }

    // Apply item extensions
    if (itemExtensions && itemExtensions.length > 0) {
      for (const ext of itemExtensions) {
        const item = rental.items.find((i) => i.itemId === ext.itemId)
        if (item) {
          item.expectedReturnDate = new Date(ext.newReturnDate)
        }
      }
      // Update global expectedReturnDate to max of all items
      const maxDate = new Date(Math.max(...rental.items.map(i => i.expectedReturnDate.getTime())))
      rental.expectedReturnDate = maxDate
    } else if (newReturnDate) {
      // Fallback: Extend all unreturned items
      if (new Date(newReturnDate) <= new Date(rental.startDate)) {
        return res.status(400).json({
          success: false,
          message: "New return date must be after start date",
        })
      }
      for (const item of rental.items) {
        const remaining = item.qty - (item.returnedQty || 0)
        if (remaining > 0) {
          item.expectedReturnDate = new Date(newReturnDate)
        }
      }
      rental.expectedReturnDate = new Date(newReturnDate)
    }

    // Recalculate estimate with new date
    const settings = await Settings.getSettings()
    const ratesToUse = rental.lockedRates && rental.lockedRates.length > 0 ? rental.lockedRates : settings.itemRates
    
    let newEstimate
    if (rental.status === "partial") {
      newEstimate = calcPartialReturnAmount(
        rental.items,
        rental.startDate,
        rental.returnHistory,
        null, // Uses item.expectedReturnDate
        ratesToUse
      )
    } else {
      newEstimate = calcEstimatedRent(
        rental.items,
        rental.startDate,
        null, // Uses item.expectedReturnDate
        ratesToUse
      )
    }

    rental.estimatedAmount = newEstimate
    await rental.save()

    const populated = await Rental.findById(rental._id)
      .populate("customerId", "name phone")
      .lean()

    res.json({
      success: true,
      data: populated,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * PUT /api/rentals/:id/return
 * Mark rental as returned (full or partial).
 * Body: { actualReturnDate, note, items?: [{itemId, qty}] }
 * If items array is provided → partial return of specific items/quantities
 * If items array is absent → return ALL remaining items
 */
export async function returnRental(req, res, next) {
  try {
    const { actualReturnDate, note, items: returnItems } = req.body
    const rental = await Rental.findById(req.params.id)

    if (!rental) {
      return res.status(404).json({
        success: false,
        message: "Rental not found",
      })
    }

    if (rental.status === "returned") {
      return res.status(400).json({
        success: false,
        message: "Rental already returned",
      })
    }

    const returnDate = actualReturnDate ? new Date(actualReturnDate) : new Date()
    const settings = await Settings.getSettings()

    // Determine what's being returned
    let itemsToReturn = []
    if (returnItems && returnItems.length > 0) {
      // Partial return — validate quantities
      for (const ri of returnItems) {
        const original = rental.items.find((i) => i.itemId === ri.itemId)
        if (!original) {
          return res.status(400).json({
            success: false,
            message: `Item ${ri.itemId} not found in this rental`,
          })
        }
        const remaining = original.qty - (original.returnedQty || 0)
        if (ri.qty > remaining) {
          return res.status(400).json({
            success: false,
            message: `Cannot return ${ri.qty} of ${ri.itemId} — only ${remaining} still out`,
          })
        }
        if (ri.qty > 0) {
          itemsToReturn.push({ itemId: ri.itemId, qty: ri.qty })
        }
      }
    } else {
      // Full return — return all remaining items
      for (const item of rental.items) {
        const remaining = item.qty - (item.returnedQty || 0)
        if (remaining > 0) {
          itemsToReturn.push({ itemId: item.itemId, qty: remaining })
        }
      }
    }

    if (itemsToReturn.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No items to return",
      })
    }

    // Update returnedQty for each item
    for (const ri of itemsToReturn) {
      const item = rental.items.find((i) => i.itemId === ri.itemId)
      item.returnedQty = (item.returnedQty || 0) + ri.qty
    }

    // Add to returnHistory
    rental.returnHistory.push({
      date: returnDate,
      items: itemsToReturn,
      note: note || "",
    })

    // Check if ALL items are now fully returned
    const allReturned = rental.items.every((i) => (i.returnedQty || 0) >= i.qty)

    if (allReturned) {
      rental.status = "returned"
      rental.actualReturnDate = returnDate

      // Calculate final amount using partial return history
      const ratesToUse = rental.lockedRates && rental.lockedRates.length > 0 ? rental.lockedRates : settings.itemRates
      const finalAmount = calcPartialReturnAmount(
        rental.items,
        rental.startDate,
        rental.returnHistory,
        returnDate,
        ratesToUse
      )
      rental.finalAmount = finalAmount
    } else {
      rental.status = "partial"

      // Update running estimate for partial returns (for display purposes)
      const ratesToUse = rental.lockedRates && rental.lockedRates.length > 0 ? rental.lockedRates : settings.itemRates
      const currentAmount = calcPartialReturnAmount(
        rental.items,
        rental.startDate,
        rental.returnHistory,
        null, // null = use today for remaining items
        ratesToUse
      )
      rental.finalAmount = currentAmount
    }

    if (note) {
      rental.notes = rental.notes ? `${rental.notes}\n${note}` : note
    }

    await rental.save()

    const populated = await Rental.findById(rental._id)
      .populate("customerId", "name phone")
      .lean()

    res.json({
      success: true,
      data: {
        ...populated,
        totalPaid: getTotalPaid(populated.payments),
        remaining: getRemaining(populated.finalAmount || populated.estimatedAmount, populated.payments),
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * GET /api/rentals/unpaid
 * All rentals (active + returned) where remaining > 0, grouped by customer
 */
export async function getUnpaidRentals(req, res, next) {
  try {
    const [rentals, settings] = await Promise.all([
      Rental.find()
        .populate("customerId", "name phone")
        .sort({ createdAt: -1 })
        .lean(),
      Settings.getSettings(),
    ])
    const catalog = settings.itemCatalog || []

    // Find rentals with unpaid balance
    const unpaidRentals = rentals
      .map((r) => ({
        ...r,
        totalPaid: getTotalPaid(r.payments),
        remaining: getRemaining(r.finalAmount || r.estimatedAmount, r.payments),
      }))
      .filter((r) => r.remaining > 0)

    // Group by customer
    const customerMap = {}
    for (const r of unpaidRentals) {
      const custId = r.customerId?._id?.toString()
      if (!custId) continue
      if (!customerMap[custId]) {
        customerMap[custId] = {
          customer: r.customerId,
          totalUnpaid: 0,
          rentals: [],
        }
      }
      customerMap[custId].totalUnpaid += r.remaining
      customerMap[custId].rentals.push({
        rentalId: r._id,
        items: r.items,
        status: r.status,
        startDate: r.startDate,
        expectedReturnDate: r.expectedReturnDate,
        actualReturnDate: r.actualReturnDate,
        amount: r.finalAmount || r.estimatedAmount,
        totalPaid: r.totalPaid,
        remaining: r.remaining,
        whatsappUrl: buildRentalWhatsApp(r, catalog).url,
      })
    }

    // Convert to sorted array (highest unpaid first)
    const unpaidCustomers = Object.values(customerMap)
      .sort((a, b) => b.totalUnpaid - a.totalUnpaid)

    const totalUnpaidAmount = unpaidCustomers.reduce((s, c) => s + c.totalUnpaid, 0)

    res.json({
      success: true,
      data: {
        customers: unpaidCustomers,
        totalCustomers: unpaidCustomers.length,
        totalUnpaidAmount,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * GET /api/rentals/:id/pdf?lang=
 * Stream a printable A4 PDF ledger receipt for a single rental (mobile/PWA-safe)
 */
export async function getRentalLedgerPDF(req, res, next) {
  try {
    const lang = req.query.lang || "en"
    const [rental, settings] = await Promise.all([
      Rental.findById(req.params.id).populate("customerId", "name phone").lean(),
      Settings.getSettings(),
    ])

    if (!rental) {
      return res.status(404).json({ success: false, message: "Rental not found" })
    }

    const catalog = settings.itemCatalog || []
    const rates = rental.lockedRates?.length ? rental.lockedRates : settings.itemRates
    const rateMap = buildRateMap(rates)
    const fmtR = (n) => `Rs. ${(n || 0).toLocaleString("en-IN")}`
    const fmtD = (d) => format(new Date(d), "dd MMM yyyy")

    // Build chronological ledger timeline matching LedgerSheet.jsx
    const events = [
      {
        type: "create",
        date: new Date(rental.startDate),
        title: "Rental Created",
        items: rental.items,
        amount: rental.estimatedAmount,
      },
    ]

    for (const p of rental.payments || []) {
      events.push({
        type: "payment",
        date: new Date(p.date),
        title: "Payment Received",
        amount: p.amount,
        note: p.note,
      })
    }

    for (const ret of rental.returnHistory || []) {
      const daysKept = calcDays(rental.startDate, ret.date)
      let batchCost = 0
      const itemsInfo = ret.items.map((ri) => {
        const cost = ri.qty * daysKept * (rateMap[ri.itemId] || 0)
        batchCost += cost
        return { ...ri, daysKept, cost }
      })
      const isFinal =
        rental.status === "returned" &&
        rental.actualReturnDate &&
        new Date(ret.date).getTime() === new Date(rental.actualReturnDate).getTime()
      events.push({
        type: "return",
        date: new Date(ret.date),
        title: isFinal ? "Final Return" : "Partial Return",
        items: itemsInfo,
        batchCost,
      })
    }

    if (rental.status !== "returned") {
      const accounted = {}
      for (const ret of rental.returnHistory || []) {
        for (const ri of ret.items) {
          accounted[ri.itemId] = (accounted[ri.itemId] || 0) + ri.qty
        }
      }
      const stillOut = []
      let stillOutCost = 0
      for (const item of rental.items) {
        const remainingQty = item.qty - (accounted[item.itemId] || 0)
        if (remainingQty > 0) {
          const expectedDays = calcDays(
            rental.startDate,
            item.expectedReturnDate || rental.expectedReturnDate
          )
          const actualDays = calcDays(rental.startDate, new Date())
          const daysToCharge = Math.max(expectedDays, actualDays)
          const cost = remainingQty * daysToCharge * (rateMap[item.itemId] || 0)
          stillOutCost += cost
          stillOut.push({ itemId: item.itemId, qty: remainingQty, daysKept: daysToCharge, cost })
        }
      }
      if (stillOut.length > 0) {
        events.push({
          type: "still_out",
          date: new Date(),
          title: "Items Still Rented (Live Estimate)",
          items: stillOut,
          batchCost: stillOutCost,
        })
      }
    }

    events.sort((a, b) => a.date - b.date)

    const actualIncurred = events
      .filter((e) => e.type === "return" || e.type === "still_out")
      .reduce((sum, e) => sum + (e.batchCost || 0), 0)
    const totalPaid = getTotalPaid(rental.payments)
    const remaining = Math.max(0, actualIncurred - totalPaid)

    const doc = new PDFDocument({ size: "A4", margin: 40 })
    const { fontMain, fontBold } = registerPdfFonts(doc)

    const safeSlug = (rental.customerId?.name || "customer")
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 24)
    const shortId = rental._id.toString().slice(-6)
    const filename = `dhanadai_ledger_${safeSlug || "receipt"}_${shortId}.pdf`

    res.setHeader("Content-Type", "application/pdf")
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`)
    doc.pipe(res)

    const pageWidth = doc.page.width - 80
    const ensureSpace = (needed = 80) => {
      if (doc.y + needed > doc.page.height - 50) doc.addPage()
    }

    // Header
    doc.font(fontBold).fontSize(20).fill("#111827").text(settings.businessName || "धनदाई रेंटल", { align: "center" })
    doc.font(fontMain).fontSize(12).fill("#6b7280").text(`Rental Ledger — ${fmtD(new Date())}`, { align: "center" })
    doc.moveDown(0.5)
    doc.strokeColor("#e5e7eb").lineWidth(1).moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).stroke()
    doc.moveDown(0.6)

    doc.font(fontBold).fontSize(12).fill("#111827").text(rental.customerId?.name || "Customer")
    if (rental.customerId?.phone) {
      doc.font(fontMain).fontSize(10).fill("#4b5563").text(`Phone: ${rental.customerId.phone}`)
    }
    doc.moveDown(0.75)

    // Timeline Events
    for (const ev of events) {
      ensureSpace(70)
      doc.font(fontMain).fontSize(9).fill("#6b7280").text(fmtD(ev.date))
      doc
        .font(fontBold)
        .fontSize(11)
        .fill(ev.type === "payment" ? "#16a34a" : "#111827")
        .text(ev.title)

      if (ev.type === "create") {
        for (const item of ev.items) {
          const itemName = resolveItemName(item.itemId, lang, catalog)
          const due = fmtD(item.expectedReturnDate || rental.expectedReturnDate)
          doc.font(fontMain).fontSize(9.5).fill("#374151").text(`  • ${item.qty}x ${itemName} (Due: ${due})`)
        }
        doc.font(fontBold).fontSize(9.5).fill("#111827").text(`  Original Estimate: ${fmtR(ev.amount)}`)
      } else if (ev.type === "payment") {
        const noteSuffix = ev.note ? ` (${ev.note})` : ""
        doc.font(fontBold).fontSize(10).fill("#16a34a").text(`  +${fmtR(ev.amount)}${noteSuffix}`)
      } else if (ev.type === "return" || ev.type === "still_out") {
        for (const item of ev.items) {
          const itemName = resolveItemName(item.itemId, lang, catalog)
          const rowY = doc.y
          doc.font(fontMain).fontSize(9.5).fill("#374151").text(`  • ${item.qty}x ${itemName} (${item.daysKept}d)`, 40, rowY, {
            width: pageWidth * 0.7,
          })
          doc.font(fontMain).fontSize(9.5).fill("#111827").text(fmtR(item.cost), 40 + pageWidth * 0.7, rowY, {
            width: pageWidth * 0.3,
            align: "right",
          })
        }
        doc.font(fontBold).fontSize(9.5).fill("#111827").text(`Rent Incurred: ${fmtR(ev.batchCost)}`, { align: "right" })
      }
      doc.moveDown(0.5)
    }

    // Billing Summary Box
    ensureSpace(115)
    doc.moveDown(0.3)
    const boxY = doc.y
    doc.roundedRect(40, boxY, pageWidth, 95, 5).fillAndStroke("#f9fafb", "#d1d5db")
    doc.font(fontBold).fontSize(11).fill("#111827").text("Billing Summary", 52, boxY + 10)

    const summaryRows = [
      ["Original Estimate", fmtR(rental.estimatedAmount), "#4b5563"],
      ["Actual Rent Incurred", fmtR(actualIncurred), "#111827"],
      ["Total Paid", fmtR(totalPaid), "#16a34a"],
      [remaining > 0 ? "Remaining Balance" : "Refund / Overpaid", fmtR(remaining), remaining > 0 ? "#dc2626" : "#111827"],
    ]

    summaryRows.forEach(([label, val, color], idx) => {
      const y = boxY + 30 + idx * 15
      const font = idx === summaryRows.length - 1 ? fontBold : fontMain
      doc.font(font).fontSize(10).fill("#374151").text(label, 52, y, { width: pageWidth * 0.6 })
      doc.font(font).fontSize(10).fill(color).text(val, 52 + pageWidth * 0.6, y, {
        width: pageWidth * 0.4 - 24,
        align: "right",
      })
    })

    doc.end()
  } catch (error) {
    next(error)
  }
}
