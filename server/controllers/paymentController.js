import Rental from "../models/Rental.js"
import { getTotalPaid, getRemaining } from "../utils/calculations.js"

/**
 * POST /api/rentals/:id/payments
 * Add a payment to a rental
 */
export async function addPayment(req, res, next) {
  try {
    const { amount, note } = req.body
    const rental = await Rental.findById(req.params.id)

    if (!rental) {
      return res.status(404).json({
        success: false,
        message: "Rental not found",
      })
    }

    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Payment amount must be greater than 0",
        field: "amount",
      })
    }

    // Check if payment exceeds remaining balance
    const totalAmount = rental.finalAmount || rental.estimatedAmount
    const currentPaid = getTotalPaid(rental.payments)
    const remaining = totalAmount - currentPaid

    if (rental.status === "returned" && amount > remaining) {
      return res.status(400).json({
        success: false,
        message: `Payment exceeds remaining balance (₹${remaining})`,
        field: "amount",
      })
    }

    rental.payments.push({
      amount,
      date: new Date(),
      note: note || "",
    })

    await rental.save()

    res.status(201).json({
      success: true,
      data: {
        rental: rental.toObject(),
        totalPaid: getTotalPaid(rental.payments),
        remaining: getRemaining(totalAmount, rental.payments),
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * DELETE /api/rentals/:id/payments/:payId
 * Remove a payment from a rental
 */
export async function removePayment(req, res, next) {
  try {
    const rental = await Rental.findById(req.params.id)

    if (!rental) {
      return res.status(404).json({
        success: false,
        message: "Rental not found",
      })
    }

    const paymentIndex = rental.payments.findIndex(
      (p) => p._id.toString() === req.params.payId
    )

    if (paymentIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      })
    }

    rental.payments.splice(paymentIndex, 1)
    await rental.save()

    const totalAmount = rental.finalAmount || rental.estimatedAmount

    res.json({
      success: true,
      data: {
        rental: rental.toObject(),
        totalPaid: getTotalPaid(rental.payments),
        remaining: getRemaining(totalAmount, rental.payments),
      },
    })
  } catch (error) {
    next(error)
  }
}
