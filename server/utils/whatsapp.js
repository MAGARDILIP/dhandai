import { DEFAULT_ITEMS, getRemaining } from "./calculations.js"
import { getRentalDaysLeft } from "./dateUtils.js"
import { format } from "date-fns"

/**
 * Get item name from catalog or fallback to DEFAULT_ITEMS
 */
function getNameFromCatalog(itemId, lang, catalog) {
  const catItem = catalog?.find((i) => i.itemId === itemId)
  if (catItem) {
    if (lang === "mr" && catItem.nameMr) return catItem.nameMr
    if (lang === "hi" && catItem.nameHi) return catItem.nameHi
    return catItem.nameEn
  }
  const defItem = DEFAULT_ITEMS.find((x) => x.id === itemId)
  if (defItem) {
    if (lang === "mr") return defItem.nameMr
    if (lang === "hi") return defItem.nameHi
    return defItem.nameEn
  }
  return itemId
}

/**
 * Build WhatsApp message for a rental reminder
 * Sends in ALL 3 languages: Marathi -> Hindi -> English
 * @param {Object} rental - Rental document (populated with customerId)
 * @param {Object} customer - Customer { name, phone }
 * @param {String} type - "1day" | "duedate" | "overdue"
 * @param {Array} catalog - itemCatalog from settings (optional)
 * @returns {String} message text
 */
export function buildWhatsAppMessage(rental, customer, type, catalog = []) {
  const unreturnedItems = rental.items.filter((i) => (i.qty - (i.returnedQty || 0)) > 0)
  const itemsToDisplay = unreturnedItems.length > 0 ? unreturnedItems : rental.items
  const allReturned = unreturnedItems.length === 0

  const itemsMr = itemsToDisplay
    .map((i) => {
      const name = getNameFromCatalog(i.itemId, "mr", catalog)
      const qty = allReturned ? i.qty : (i.qty - (i.returnedQty || 0))
      const dueDate = format(new Date(i.expectedReturnDate || rental.expectedReturnDate), "dd/MM/yyyy")
      return allReturned ? `- ${name} x${qty} (परत केले)` : `- ${name} x${qty} (परत: ${dueDate})`
    })
    .join("\n")

  const itemsHi = itemsToDisplay
    .map((i) => {
      const name = getNameFromCatalog(i.itemId, "hi", catalog)
      const qty = allReturned ? i.qty : (i.qty - (i.returnedQty || 0))
      const dueDate = format(new Date(i.expectedReturnDate || rental.expectedReturnDate), "dd/MM/yyyy")
      return allReturned ? `- ${name} x${qty} (वापस)` : `- ${name} x${qty} (वापसी: ${dueDate})`
    })
    .join("\n")

  const itemsEn = itemsToDisplay
    .map((i) => {
      const name = getNameFromCatalog(i.itemId, "en", catalog)
      const qty = allReturned ? i.qty : (i.qty - (i.returnedQty || 0))
      const dueDate = format(new Date(i.expectedReturnDate || rental.expectedReturnDate), "dd/MM/yyyy")
      return allReturned ? `- ${name} x${qty} (Returned)` : `- ${name} x${qty} (Due: ${dueDate})`
    })
    .join("\n")

  const remaining = getRemaining(
    rental.finalAmount || rental.estimatedAmount,
    rental.payments
  )

  const actionMr = {
    "1day": "कृपया वेळेवर परत करा.",
    "duedate": "कृपया आजच परत करा.",
    "overdue": "काही सामान थकबाकी आहे!\nकृपया तात्काळ परत करा.",
  }

  const actionHi = {
    "1day": "कृपया समय पर वापस करें.",
    "duedate": "कृपया आज ही वापस करें.",
    "overdue": "कुछ सामान बकाया है!\nकृपया तुरंत वापस करें.",
  }

  const actionEn = {
    "1day": "Please return on time.",
    "duedate": "Please return today.",
    "overdue": "Some items are overdue!\nPlease return immediately.",
  }

  const urgentTag = type === "overdue" ? "[URGENT] " : ""

  const message = [
    `${urgentTag}नमस्कार ${customer.name},`,
    ``,
    `सामान (धनदाई सेंट्रिंग):`,
    itemsMr,
    ``,
    `बाकी रक्कम: Rs.${remaining}`,
    actionMr[type],
    ``,
    `---`,
    ``,
    `सामान:`,
    itemsHi,
    ``,
    `बकाया राशि: Rs.${remaining}`,
    actionHi[type],
    ``,
    `---`,
    ``,
    `Items:`,
    itemsEn,
    ``,
    `Balance: Rs.${remaining}`,
    actionEn[type],
    ``,
    `धन्यवाद! - धनदाई सेंट्रिंग`,
  ].join("\n")

  return message
}

/**
 * Build WhatsApp deep link URL
 * @param {String} phone - 10-digit phone number
 * @param {String} message - Pre-filled message text
 * @returns {String} WhatsApp URL
 */
export function buildWhatsAppUrl(phone, message) {
  const digits = String(phone || "").replace(/\D/g, "")
  const normalized = digits.length === 10 ? `91${digits}` : digits
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
}

/**
 * Determine reminder type and generate full WhatsApp deep-link URL for a rental
 */
export function buildRentalWhatsApp(rental, catalog = []) {
  const customer = rental.customerId
  if (!customer?.phone) return { type: "overdue", message: "", url: "" }

  const minDaysLeft = getRentalDaysLeft(rental)
  let type = "overdue"
  if (minDaysLeft === 0) type = "duedate"
  else if (minDaysLeft > 0) type = "1day"

  const message = buildWhatsAppMessage(rental, customer, type, catalog)
  const url = buildWhatsAppUrl(customer.phone, message)
  return { type, message, url }
}
