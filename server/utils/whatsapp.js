import { DEFAULT_ITEMS } from "./calculations.js"
import { getRemaining } from "./calculations.js"
import { getDaysLeft } from "./dateUtils.js"
import { format } from "date-fns"

/**
 * Build WhatsApp message for a rental reminder
 * @param {Object} rental - Rental document (populated with customerId)
 * @param {Object} customer - Customer { name, phone }
 * @param {String} type - "1day" | "duedate" | "overdue"
 * @param {String} lang - "mr" | "hi" | "en"
 * @returns {String} message text
 */
export function buildWhatsAppMessage(rental, customer, type, lang = "mr") {
  const itemsList = rental.items
    .map((i) => {
      const item = DEFAULT_ITEMS.find((x) => x.id === i.itemId)
      const name = lang === "mr" ? item?.nameMr : lang === "hi" ? item?.nameHi : item?.nameEn
      return `${name || i.itemId} ×${i.qty}`
    })
    .join(", ")

  const remaining = getRemaining(
    rental.finalAmount || rental.estimatedAmount,
    rental.payments
  )

  const returnDateStr = format(new Date(rental.expectedReturnDate), "dd/MM/yyyy")
  const daysOverdue = Math.abs(getDaysLeft(rental.expectedReturnDate))

  const templates = {
    mr: {
      "1day": `🙏 नमस्कार ${customer.name},\n\nधनदाई सेंट्रिंगचे सामान:\n📦 ${itemsList}\n\n📅 उद्या ${returnDateStr} ला परत करायचे आहे.\n💰 बाकी रक्कम: ₹${remaining}\n\nकृपया वेळेवर परत करा.\nधन्यवाद! 🙏`,
      "duedate": `🙏 नमस्कार ${customer.name},\n\nधनदाई सेंट्रिंगचे सामान:\n📦 ${itemsList}\n\n📅 आज ${returnDateStr} ला परत करायचे आहे.\n💰 बाकी रक्कम: ₹${remaining}\n\nकृपया आजच परत करा.\nधन्यवाद! 🙏`,
      "overdue": `⚠️ नमस्कार ${customer.name},\n\nधनदाई सेंट्रिंगचे सामान:\n📦 ${itemsList}\n\n⏰ ${daysOverdue} दिवसांपासून थकबाकी आहे!\n💰 एकूण बाकी: ₹${remaining}\n\nकृपया तातडीने परत करा.\nधन्यवाद! 🙏`,
    },
    hi: {
      "1day": `🙏 नमस्ते ${customer.name},\n\nधनदाई सेंट्रिंग का सामान:\n📦 ${itemsList}\n\n📅 कल ${returnDateStr} को वापस करना है.\n💰 बकाया राशि: ₹${remaining}\n\nकृपया समय पर वापस करें.\nधन्यवाद! 🙏`,
      "duedate": `🙏 नमस्ते ${customer.name},\n\nधनदाई सेंट्रिंग का सामान:\n📦 ${itemsList}\n\n📅 आज ${returnDateStr} को वापस करना है.\n💰 बकाया राशि: ₹${remaining}\n\nकृपया आज ही वापस करें.\nधन्यवाद! 🙏`,
      "overdue": `⚠️ नमस्ते ${customer.name},\n\nधनदाई सेंट्रिंग का सामान:\n📦 ${itemsList}\n\n⏰ ${daysOverdue} दिन से बकाया है!\n💰 कुल बकाया: ₹${remaining}\n\nकृपया तुरंत वापस करें.\nधन्यवाद! 🙏`,
    },
    en: {
      "1day": `Hi ${customer.name},\n\nDhanadai Centering items:\n📦 ${itemsList}\n\n📅 Due tomorrow ${returnDateStr}.\n💰 Balance: ₹${remaining}\n\nPlease return on time.\nThank you! 🙏`,
      "duedate": `Hi ${customer.name},\n\nDhanadai Centering items:\n📦 ${itemsList}\n\n📅 Due today ${returnDateStr}.\n💰 Balance: ₹${remaining}\n\nPlease return today.\nThank you! 🙏`,
      "overdue": `⚠️ Hi ${customer.name},\n\nDhanadai Centering items:\n📦 ${itemsList}\n\n⏰ ${daysOverdue} days overdue!\n💰 Balance: ₹${remaining}\n\nPlease return immediately.\nThank you! 🙏`,
    },
  }

  return templates[lang]?.[type] || templates["en"][type]
}

/**
 * Build WhatsApp deep link URL
 * @param {String} phone - 10-digit phone number
 * @param {String} message - Pre-filled message text
 * @returns {String} WhatsApp URL
 */
export function buildWhatsAppUrl(phone, message) {
  return `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`
}
