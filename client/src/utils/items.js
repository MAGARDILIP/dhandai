/**
 * Shared item definitions — mirror of server DEFAULT_ITEMS
 * Used for display names and rate lookup on the client
 */
export const ITEMS = [
  { id: "plate_2x3", nameEn: "Plate 2'×3'", nameMr: "प्लेट २'×३'", nameHi: "प्लेट २'×३'", defaultRate: 2 },
  { id: "plate_18x3", nameEn: "Plate 18\"×3'", nameMr: "प्लेट १८\"×३'", nameHi: "प्लेट १८\"×३'", defaultRate: 2 },
  { id: "plate_15x3", nameEn: "Plate 15\"×3'", nameMr: "प्लेट १५\"×३'", nameHi: "प्लेट १५\"×३'", defaultRate: 2 },
  { id: "plate_12x3", nameEn: "Plate 12\"×3'", nameMr: "प्लेट १२\"×३'", nameHi: "प्लेट १२\"×३'", defaultRate: 2 },
  { id: "plate_9x3", nameEn: "Plate 9\"×3'", nameMr: "प्लेट ९\"×३'", nameHi: "प्लेट ९\"×३'", defaultRate: 2 },
  { id: "jack", nameEn: "Jack (8'-14')", nameMr: "जॅक (८'-१४')", nameHi: "जैक (८'-१४')", defaultRate: 3 },
  { id: "chavi", nameEn: "Chavi (8'-16')", nameMr: "चावी (८'-१६')", nameHi: "चावी (८'-१६')", defaultRate: 4 },
  { id: "damas", nameEn: "Damas Machine", nameMr: "धम्मस मशीन", nameHi: "धम्मस मशीन", defaultRate: 1000 },
]

/**
 * Get display name for an item by ID
 * @param {string} itemId - e.g. "plate_2x3"
 * @param {string} lang - "en" | "mr" | "hi"
 * @returns {string} localized name or raw ID as fallback
 */
export function getItemName(itemId, lang = "en") {
  const item = ITEMS.find((i) => i.id === itemId)
  if (!item) return itemId
  if (lang === "mr") return item.nameMr
  if (lang === "hi") return item.nameHi
  return item.nameEn
}

/**
 * Format a rental's items array into a readable string
 * @param {Array} items - [{itemId, qty}]
 * @param {string} lang
 * @returns {string} e.g. "प्लेट २'×३' ×5, जॅक ×2"
 */
export function formatItems(items, lang = "en") {
  if (!items?.length) return ""
  return items.map((i) => `${getItemName(i.itemId, lang)} ×${i.qty}`).join(", ")
}

/**
 * Format INR amount
 */
export function formatINR(n) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n || 0)
}
