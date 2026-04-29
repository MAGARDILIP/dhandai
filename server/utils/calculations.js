import { differenceInDays } from "date-fns"

// Default item definitions — used as seed values
// At runtime, rates come from Settings.itemRates in database
export const DEFAULT_ITEMS = [
  { id: "plate_2x3", nameEn: "Plate 2'×3'", nameMr: "प्लेट २'×३'", nameHi: "प्लेट २'×३'", defaultRate: 2, unit: "pcs" },
  { id: "plate_18x3", nameEn: "Plate 18\"×3'", nameMr: "प्लेट १८\"×३'", nameHi: "प्लेट १८\"×३'", defaultRate: 2, unit: "pcs" },
  { id: "plate_15x3", nameEn: "Plate 15\"×3'", nameMr: "प्लेट १५\"×३'", nameHi: "प्लेट १५\"×३'", defaultRate: 2, unit: "pcs" },
  { id: "plate_12x3", nameEn: "Plate 12\"×3'", nameMr: "प्लेट १२\"×३'", nameHi: "प्लेट १२\"×३'", defaultRate: 2, unit: "pcs" },
  { id: "plate_9x3", nameEn: "Plate 9\"×3'", nameMr: "प्लेट ९\"×३'", nameHi: "प्लेट ९\"×३'", defaultRate: 2, unit: "pcs" },
  { id: "jack", nameEn: "Jack (8'-14')", nameMr: "जॅक (८' ते १४')", nameHi: "जैक (८' से १४')", defaultRate: 3, unit: "pcs" },
  { id: "chavi", nameEn: "Chavi (8'-16')", nameMr: "चावी (८' ते १६')", nameHi: "चावी (८' से १६')", defaultRate: 4, unit: "pcs" },
  { id: "damas", nameEn: "Damas Machine", nameMr: "धम्मस मशीन", nameHi: "धम्मस मशीन", defaultRate: 1000, unit: "machine" },
]

/**
 * Get item display name by language
 */
export function getItemName(item, lang = "en") {
  if (lang === "mr") return item.nameMr
  if (lang === "hi") return item.nameHi
  return item.nameEn
}

/**
 * Build rate map: merge defaults with DB-stored custom rates
 * @param {Array} customRates - [{itemId, rate}] from Settings.itemRates
 * @returns {Object} { itemId: rate }
 */
export function buildRateMap(customRates = []) {
  const rateMap = Object.fromEntries(
    DEFAULT_ITEMS.map((i) => [i.id, i.defaultRate])
  )
  for (const { itemId, rate } of customRates) {
    rateMap[itemId] = rate
  }
  return rateMap
}

/**
 * Calculate number of rental days (minimum 1)
 */
export function calcDays(startDate, returnDate) {
  return Math.max(1, differenceInDays(new Date(returnDate), new Date(startDate)))
}

/**
 * Calculate estimated rent based on items, dates, and rates
 * @param {Array} items - [{itemId, qty}]
 * @param {Date} startDate
 * @param {Date} returnDate
 * @param {Array} customRates - [{itemId, rate}] from Settings
 * @returns {Number} total estimated rent
 */
export function calcEstimatedRent(items, startDate, returnDate, customRates = []) {
  const days = calcDays(startDate, returnDate)
  const rateMap = buildRateMap(customRates)
  return items.reduce((sum, { itemId, qty }) => {
    return sum + (rateMap[itemId] || 0) * qty * days
  }, 0)
}

/**
 * Calculate final rent using actual return date
 */
export function calcFinalRent(items, startDate, actualReturnDate, customRates = []) {
  return calcEstimatedRent(items, startDate, actualReturnDate, customRates)
}

/**
 * Sum of all payment amounts
 */
export function getTotalPaid(payments = []) {
  return payments.reduce((sum, p) => sum + p.amount, 0)
}

/**
 * Remaining balance after payments
 */
export function getRemaining(amount, payments = []) {
  return Math.max(0, amount - getTotalPaid(payments))
}
