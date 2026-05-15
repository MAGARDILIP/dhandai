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
 * Get the minimum days left across all unreturned items
 */
export function getRentalDaysLeft(rental) {
  let minDaysLeft = Infinity
  const today = startOfDay(new Date())

  if (rental.items && rental.items.length > 0) {
    for (const item of rental.items) {
      if ((item.qty - (item.returnedQty || 0)) > 0) {
        if (item.expectedReturnDate) {
          const dl = differenceInDays(startOfDay(new Date(item.expectedReturnDate)), today)
          if (dl < minDaysLeft) minDaysLeft = dl
        }
      }
    }
  }

  if (minDaysLeft === Infinity) {
    return getDaysLeft(rental.expectedReturnDate)
  }
  return minDaysLeft
}

/**
 * Determine rental status based on dates
 */
export function getRentalStatus(rental) {
  if (rental.status === "returned") return "returned"

  const daysLeft = getRentalDaysLeft(rental)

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
