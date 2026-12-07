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
 * Resolve item display name by ID from Settings.itemCatalog, falling back to DEFAULT_ITEMS.
 */
export function resolveItemName(itemId, lang = "en", catalog = []) {
  const catItem = catalog?.find((c) => c.itemId === itemId)
  if (catItem) {
    if (lang === "mr") return catItem.nameMr || catItem.nameEn
    if (lang === "hi") return catItem.nameHi || catItem.nameEn
    return catItem.nameEn
  }
  const itemDef = DEFAULT_ITEMS.find((d) => d.id === itemId)
  return itemDef ? getItemName(itemDef, lang) : itemId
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
 * If globalActualDate is provided (e.g., final return), it forces that date.
 * Otherwise, it calculates live estimate using max(now, item.expectedReturnDate).
 * @param {Array} items - [{itemId, qty, expectedReturnDate}]
 * @param {Date} startDate
 * @param {Date|null} globalActualDate
 * @param {Array} customRates - [{itemId, rate}] from Settings
 * @returns {Number} total estimated rent
 */
export function calcEstimatedRent(items, startDate, globalActualDate = null, customRates = []) {
  const rateMap = buildRateMap(customRates)
  const now = new Date()
  return items.reduce((sum, item) => {
    let targetDate;
    if (globalActualDate) {
      targetDate = globalActualDate;
    } else {
      const itemExpected = item.expectedReturnDate ? new Date(item.expectedReturnDate) : now;
      targetDate = now > itemExpected ? now : itemExpected;
    }
    const days = calcDays(startDate, targetDate)
    return sum + (rateMap[item.itemId] || 0) * item.qty * days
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

/**
 * Calculate total rent for a rental with partial returns.
 * Each returnHistory entry records items returned on a specific date.
 * Cost = sum of (each return batch: qty × days_out × rate) + (still out items: qty × days_so_far × rate)
 *
 * @param {Array} items - [{itemId, qty, returnedQty}] original items
 * @param {Date} startDate
 * @param {Array} returnHistory - [{date, items: [{itemId, qty}]}]
 * @param {Date|null} finalReturnDate - if fully returned, the last return date; else today for estimate
 * @param {Array} customRates - [{itemId, rate}] from Settings
 * @returns {Number} total rent
 */
export function calcPartialReturnAmount(items, startDate, returnHistory = [], finalReturnDate = null, customRates = []) {
  const rateMap = buildRateMap(customRates)
  let total = 0

  // Track how many of each item have been accounted for (returned in batches)
  const accounted = {} // itemId -> qty already returned
  for (const item of items) {
    accounted[item.itemId] = 0
  }

  // Process each return event (sorted by date)
  const sortedReturns = [...returnHistory].sort((a, b) => new Date(a.date) - new Date(b.date))

  for (const ret of sortedReturns) {
    const days = calcDays(startDate, ret.date)
    for (const ri of ret.items) {
      const rate = rateMap[ri.itemId] || 0
      total += ri.qty * days * rate
      accounted[ri.itemId] = (accounted[ri.itemId] || 0) + ri.qty
    }
  }

  // For items still out (not yet returned or partially returned)
  const now = new Date()
  for (const item of items) {
    const remaining = item.qty - (accounted[item.itemId] || 0)
    if (remaining > 0) {
      let targetDate;
      if (finalReturnDate) {
        targetDate = finalReturnDate;
      } else {
        const itemExpected = item.expectedReturnDate ? new Date(item.expectedReturnDate) : now;
        targetDate = now > itemExpected ? now : itemExpected;
      }
      const days = calcDays(startDate, targetDate)
      const rate = rateMap[item.itemId] || 0
      total += remaining * days * rate
    }
  }

  return total
}
