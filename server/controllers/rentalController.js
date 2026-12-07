import Rental from "../models/Rental.js"
import Customer from "../models/Customer.js"
import Settings from "../models/Settings.js"
import {
  calcEstimatedRent,
  calcFinalRent,
  calcPartialReturnAmount,
  getTotalPaid,
  getRemaining,
} from "../utils/calculations.js"
import { getDaysLeft, getRentalStatus, getRentalDaysLeft } from "../utils/dateUtils.js"
import { buildRentalWhatsApp } from "../utils/whatsapp.js"
import { startOfMonth, endOfMonth } from "date-fns"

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
