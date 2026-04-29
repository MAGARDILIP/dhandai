import { differenceInDays, startOfDay } from "date-fns"

/**
 * Get days left until expected return date.
 * Negative = overdue, 0 = due today, positive = days remaining
 */
export function getDaysLeft(expectedReturnDate) {
  const today = startOfDay(new Date())
  const returnDate = startOfDay(new Date(expectedReturnDate))
  return differenceInDays(returnDate, today)
}

/**
 * Determine rental status based on dates
 */
export function getRentalStatus(rental) {
  if (rental.status === "returned") return "returned"

  const daysLeft = getDaysLeft(rental.expectedReturnDate)

  if (daysLeft < 0) return "overdue"
  if (daysLeft === 0) return "due_today"
  if (daysLeft === 1) return "due_tomorrow"
  return "active"
}

/**
 * Get today's date at start of day (IST-aware)
 */
export function getToday() {
  return startOfDay(new Date())
}
