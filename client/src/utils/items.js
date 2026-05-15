/**
 * Shared item utilities
 * Items are now loaded from the database (Settings.itemCatalog).
 * ITEMS is kept as a fallback only for when settings haven't loaded yet.
 */
export const ITEMS = [
  { id: "plate_2x3", nameEn: "Plate 2'\u00d73'", nameMr: "\u092a\u094d\u0932\u0947\u091f \u0968'\u00d7\u0969'", nameHi: "\u092a\u094d\u0932\u0947\u091f \u0968'\u00d7\u0969'", defaultRate: 2 },
  { id: "plate_18x3", nameEn: "Plate 18\"x3'", nameMr: "\u092a\u094d\u0932\u0947\u091f \u0967\u096e\"x\u0969'", nameHi: "\u092a\u094d\u0932\u0947\u091f \u0967\u096e\"x\u0969'", defaultRate: 2 },
  { id: "plate_15x3", nameEn: "Plate 15\"x3'", nameMr: "\u092a\u094d\u0932\u0947\u091f \u0967\u096b\"x\u0969'", nameHi: "\u092a\u094d\u0932\u0947\u091f \u0967\u096b\"x\u0969'", defaultRate: 2 },
  { id: "plate_12x3", nameEn: "Plate 12\"x3'", nameMr: "\u092a\u094d\u0932\u0947\u091f \u0967\u0968\"x\u0969'", nameHi: "\u092a\u094d\u0932\u0947\u091f \u0967\u0968\"x\u0969'", defaultRate: 2 },
  { id: "plate_9x3", nameEn: "Plate 9\"x3'", nameMr: "\u092a\u094d\u0932\u0947\u091f \u096f\"x\u0969'", nameHi: "\u092a\u094d\u0932\u0947\u091f \u096f\"x\u0969'", defaultRate: 2 },
  { id: "jack", nameEn: "Jack (8'-14')", nameMr: "\u091c\u0945\u0915 (\u096e'-\u0967\u096a')", nameHi: "\u091c\u0948\u0915 (\u096e'-\u0967\u096a')", defaultRate: 3 },
  { id: "chavi", nameEn: "Chavi (8'-16')", nameMr: "\u091a\u093e\u0935\u0940 (\u096e'-\u0967\u096c')", nameHi: "\u091a\u093e\u0935\u0940 (\u096e'-\u0967\u096c')", defaultRate: 4 },
  { id: "damas", nameEn: "Damas Machine", nameMr: "\u0927\u092e\u094d\u092e\u0938 \u092e\u0936\u0940\u0928", nameHi: "\u0927\u092e\u094d\u092e\u0938 \u092e\u0936\u0940\u0928", defaultRate: 1000 },
]

/**
 * Get display name for an item by ID
 * Tries catalog first, then falls back to hardcoded ITEMS
 * @param {string} itemId - e.g. "plate_2x3"
 * @param {string} lang - "en" | "mr" | "hi"
 * @param {Array} catalog - itemCatalog from settings (optional)
 * @returns {string} localized name or raw ID as fallback
 */
export function getItemName(itemId, lang = "en", catalog = null) {
  // Try catalog first
  if (catalog) {
    const catItem = catalog.find((i) => i.itemId === itemId)
    if (catItem) {
      if (lang === "mr" && catItem.nameMr) return catItem.nameMr
      if (lang === "hi" && catItem.nameHi) return catItem.nameHi
      return catItem.nameEn
    }
  }
  // Fallback to hardcoded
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
 * @param {Array} catalog - itemCatalog from settings (optional)
 * @returns {string} e.g. "Plate 2'x3' x5, Jack x2"
 */
export function formatItems(items, lang = "en", catalog = null) {
  if (!items?.length) return ""
  return items.map((i) => `${getItemName(i.itemId, lang, catalog)} x${i.qty}`).join(", ")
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
