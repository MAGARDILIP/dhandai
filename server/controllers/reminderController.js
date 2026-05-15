import Rental from "../models/Rental.js"
import Settings from "../models/Settings.js"
import { buildWhatsAppMessage, buildWhatsAppUrl } from "../utils/whatsapp.js"
import { getRemaining } from "../utils/calculations.js"
import { getRentalDaysLeft } from "../utils/dateUtils.js"

/**
 * Core reminder logic — used by cron job to track which rentals need attention.
 * Does NOT auto-send anything. Just marks rentals that need WhatsApp follow-up.
 */
export async function runDailyReminders() {
  const rentals = await Rental.find({ status: { $in: ["active", "partial"] } }).populate(
    "customerId",
    "name phone"
  )

  let overdue = 0
  let dueToday = 0
  let dueTomorrow = 0

  for (const rental of rentals) {
    if (!rental.customerId) continue

    const minDaysLeft = getRentalDaysLeft(rental)

    if (minDaysLeft === Infinity) continue

    if (minDaysLeft < 0) overdue++
    else if (minDaysLeft === 0) dueToday++
    else if (minDaysLeft === 1) dueTomorrow++
  }

  const summary = { overdue, dueToday, dueTomorrow, total: rentals.length }
  console.log(`[REMINDER] Daily check — overdue: ${overdue}, dueToday: ${dueToday}, dueTomorrow: ${dueTomorrow}`)
  return summary
}

// ==================== Route Handlers ====================

/**
 * GET /api/reminders/pending
 * Get all rentals that need WhatsApp reminders (overdue + due today + due tomorrow)
 */
export async function getPendingReminders(req, res, next) {
  try {
    const settings = await Settings.getSettings()
    const catalog = settings.itemCatalog || []

    const rentals = await Rental.find({ status: { $in: ["active", "partial"] } }).populate(
      "customerId",
      "name phone"
    )

    const pending = []

    for (const rental of rentals) {
      if (!rental.customerId) continue

      const minDaysLeft = getRentalDaysLeft(rental)

      if (minDaysLeft === Infinity) continue

      let type = null
      if (minDaysLeft === 1) type = "1day"
      else if (minDaysLeft === 0) type = "duedate"
      else if (minDaysLeft < 0) type = "overdue"

      if (!type) continue

      const message = buildWhatsAppMessage(rental, rental.customerId, type, catalog)
      const url = buildWhatsAppUrl(rental.customerId.phone, message)

      pending.push({
        rentalId: rental._id,
        customer: {
          name: rental.customerId.name,
          phone: rental.customerId.phone,
        },
        type,
        daysOverdue: type === "overdue" ? Math.abs(minDaysLeft) : 0,
        daysLeft: minDaysLeft,
        remaining: getRemaining(rental.finalAmount || rental.estimatedAmount, rental.payments),
        whatsappUrl: url,
        items: rental.items,
      })
    }

    // Sort: overdue first, then due today, then tomorrow
    pending.sort((a, b) => a.daysLeft - b.daysLeft)

    res.json({
      success: true,
      data: {
        pending,
        summary: {
          overdue: pending.filter((p) => p.type === "overdue").length,
          dueToday: pending.filter((p) => p.type === "duedate").length,
          dueTomorrow: pending.filter((p) => p.type === "1day").length,
        },
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * POST /api/reminders/mark-sent/:rentalId
 * Mark a reminder as sent (after user manually sends via WhatsApp)
 */
export async function markReminderSent(req, res, next) {
  try {
    const rental = await Rental.findById(req.params.rentalId)
    if (!rental) {
      return res.status(404).json({ success: false, message: "Rental not found" })
    }

    const minDaysLeft = getRentalDaysLeft(rental)

    let type = "overdue"
    if (minDaysLeft === 1) type = "1day"
    else if (minDaysLeft === 0) type = "duedate"

    await Rental.findByIdAndUpdate(rental._id, {
      $push: { reminderHistory: { type, sentAt: new Date() } },
      lastReminderAt: new Date(),
    })

    res.json({ success: true, data: { type, sentAt: new Date() } })
  } catch (error) {
    next(error)
  }
}

/**
 * GET /api/reminders/whatsapp/:rentalId?lang=mr
 * Get WhatsApp deep link URL for a specific rental
 */
export async function getWhatsAppUrl(req, res, next) {
  try {
    const rental = await Rental.findById(req.params.rentalId).populate(
      "customerId",
      "name phone"
    )

    if (!rental) {
      return res.status(404).json({ success: false, message: "Rental not found" })
    }

    const minDaysLeft = getRentalDaysLeft(rental)

    let type = "overdue"
    if (minDaysLeft === 1) type = "1day"
    else if (minDaysLeft === 0) type = "duedate"
    else if (minDaysLeft > 0) type = "1day"

    const settings = await Settings.getSettings()
    const catalog = settings.itemCatalog || []

    const message = buildWhatsAppMessage(rental, rental.customerId, type, catalog)
    const url = buildWhatsAppUrl(rental.customerId.phone, message)

    res.json({
      success: true,
      data: { url, message, type },
    })
  } catch (error) {
    next(error)
  }
}
