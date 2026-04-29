import Rental from "../models/Rental.js"
import Settings from "../models/Settings.js"
import { buildWhatsAppMessage, buildWhatsAppUrl } from "../utils/whatsapp.js"
import { differenceInDays, startOfDay } from "date-fns"

/**
 * Core reminder logic — used by cron job to track which rentals need attention.
 * Does NOT auto-send anything. Just marks rentals that need WhatsApp follow-up.
 */
export async function runDailyReminders() {
  const today = startOfDay(new Date())
  const rentals = await Rental.find({ status: "active" }).populate(
    "customerId",
    "name phone"
  )

  let overdue = 0
  let dueToday = 0
  let dueTomorrow = 0

  for (const rental of rentals) {
    if (!rental.customerId) continue

    const daysLeft = differenceInDays(
      startOfDay(new Date(rental.expectedReturnDate)),
      today
    )

    if (daysLeft < 0) overdue++
    else if (daysLeft === 0) dueToday++
    else if (daysLeft === 1) dueTomorrow++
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
    const today = startOfDay(new Date())
    const settings = await Settings.getSettings()
    const lang = settings.language || "mr"

    const rentals = await Rental.find({ status: "active" }).populate(
      "customerId",
      "name phone"
    )

    const pending = []

    for (const rental of rentals) {
      if (!rental.customerId) continue

      const daysLeft = differenceInDays(
        startOfDay(new Date(rental.expectedReturnDate)),
        today
      )

      let type = null
      if (daysLeft === 1) type = "1day"
      else if (daysLeft === 0) type = "duedate"
      else if (daysLeft < 0) type = "overdue"

      if (!type) continue

      const message = buildWhatsAppMessage(rental, rental.customerId, type, lang)
      const url = buildWhatsAppUrl(rental.customerId.phone, message)

      pending.push({
        rentalId: rental._id,
        customer: {
          name: rental.customerId.name,
          phone: rental.customerId.phone,
        },
        type,
        daysOverdue: type === "overdue" ? Math.abs(daysLeft) : 0,
        daysLeft,
        remaining: (rental.finalAmount || rental.estimatedAmount) -
          (rental.advancePayment + rental.payments.reduce((s, p) => s + p.amount, 0)),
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

    const daysLeft = differenceInDays(
      startOfDay(new Date(rental.expectedReturnDate)),
      startOfDay(new Date())
    )

    let type = "overdue"
    if (daysLeft === 1) type = "1day"
    else if (daysLeft === 0) type = "duedate"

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

    const lang = req.query.lang || "mr"
    const daysLeft = differenceInDays(
      startOfDay(new Date(rental.expectedReturnDate)),
      startOfDay(new Date())
    )

    let type = "overdue"
    if (daysLeft === 1) type = "1day"
    else if (daysLeft === 0) type = "duedate"
    else if (daysLeft > 0) type = "1day"

    const message = buildWhatsAppMessage(rental, rental.customerId, type, lang)
    const url = buildWhatsAppUrl(rental.customerId.phone, message)

    res.json({
      success: true,
      data: { url, message, type },
    })
  } catch (error) {
    next(error)
  }
}
