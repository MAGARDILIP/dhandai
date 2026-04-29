import Rental from "../models/Rental.js"
import Customer from "../models/Customer.js"
import Settings from "../models/Settings.js"
import {
  calcEstimatedRent,
  calcFinalRent,
  getTotalPaid,
  getRemaining,
} from "../utils/calculations.js"
import { getDaysLeft, getRentalStatus } from "../utils/dateUtils.js"
import { startOfMonth, endOfMonth } from "date-fns"

/**
 * GET /api/rentals
 * All active rentals with customer info. Optional ?status= filter.
 */
export async function getAllRentals(req, res, next) {
  try {
    const filter = { status: "active" }

    const rentals = await Rental.find(filter)
      .populate("customerId", "name phone")
      .sort({ expectedReturnDate: 1 })
      .lean()

    // Enrich with computed status
    const enriched = rentals.map((rental) => ({
      ...rental,
      computedStatus: getRentalStatus(rental),
      daysLeft: getDaysLeft(rental.expectedReturnDate),
      totalPaid: getTotalPaid(rental.payments),
      remaining: getRemaining(
        rental.finalAmount || rental.estimatedAmount,
        rental.payments
      ),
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
    const activeRentals = await Rental.find({ status: "active" })
      .populate("customerId", "name phone")
      .lean()

    let overdue = 0
    let dueToday = 0
    let dueTomorrow = 0
    let active = activeRentals.length
    const alertRentals = []

    for (const rental of activeRentals) {
      const status = getRentalStatus(rental)
      const daysLeft = getDaysLeft(rental.expectedReturnDate)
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
        })
      } else if (status === "due_tomorrow") {
        dueTomorrow++
      }
    }

    // Monthly stats — current month
    const now = new Date()
    const monthStart = startOfMonth(now)
    const monthEnd = endOfMonth(now)

    const monthlyRentals = await Rental.find({
      createdAt: { $gte: monthStart, $lte: monthEnd },
    }).lean()

    const monthlyEarnings = monthlyRentals.reduce((sum, r) => {
      if (r.status === "returned" && r.finalAmount) {
        return sum + r.finalAmount
      }
      return sum
    }, 0)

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
        monthlyRentals: monthlyRentals.length,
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

    // Get custom rates from settings
    const settings = await Settings.getSettings()
    const estimatedAmount = calcEstimatedRent(
      items,
      startDate,
      expectedReturnDate,
      settings.itemRates
    )

    // Build rental
    const rentalData = {
      customerId,
      items,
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
    const { newReturnDate } = req.body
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

    if (new Date(newReturnDate) <= new Date(rental.startDate)) {
      return res.status(400).json({
        success: false,
        message: "New return date must be after start date",
      })
    }

    // Recalculate estimate with new date
    const settings = await Settings.getSettings()
    const newEstimate = calcEstimatedRent(
      rental.items,
      rental.startDate,
      newReturnDate,
      settings.itemRates
    )

    rental.expectedReturnDate = new Date(newReturnDate)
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
 * Mark rental as returned, calculate final amount
 */
export async function returnRental(req, res, next) {
  try {
    const { actualReturnDate, note } = req.body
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

    // Calculate final rent based on actual days
    const settings = await Settings.getSettings()
    const finalAmount = calcFinalRent(
      rental.items,
      rental.startDate,
      returnDate,
      settings.itemRates
    )

    rental.actualReturnDate = returnDate
    rental.finalAmount = finalAmount
    rental.status = "returned"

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
        remaining: getRemaining(finalAmount, populated.payments),
      },
    })
  } catch (error) {
    next(error)
  }
}
