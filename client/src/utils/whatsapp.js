export function buildFallbackWhatsAppUrl(phone) {
  const digits = String(phone || "").replace(/\D/g, "")
  const normalized = digits.length === 10 ? `91${digits}` : digits
  return `https://wa.me/${normalized}`
}

/**
 * Open a WhatsApp deep-link synchronously so mobile browsers / standalone PWAs
 * preserve transient user activation and hand off to the WhatsApp app.
 */
export function openWhatsAppUrl(url) {
  const popup = window.open(url, "_blank", "noopener,noreferrer")
  if (!popup) {
    window.location.assign(url)
  }
}

/**
 * Launch WhatsApp for a rental using a preloaded URL when available,
 * or reserving a window synchronously before fetching from the API.
 */
export async function launchWhatsApp({ preloadedUrl, rentalId, phone, getWhatsAppUrl }) {
  if (preloadedUrl) {
    openWhatsAppUrl(preloadedUrl)
    return
  }

  const pendingWin = window.open("", "_blank")
  let targetUrl = buildFallbackWhatsAppUrl(phone)

  try {
    if (rentalId && getWhatsAppUrl) {
      const res = await getWhatsAppUrl(rentalId)
      if (res?.data?.data?.url) {
        targetUrl = res.data.data.url
      }
    }
  } catch {
    // Fall back to phone-only WhatsApp link
  }

  if (pendingWin && !pendingWin.closed) {
    pendingWin.location.href = targetUrl
  } else {
    window.location.assign(targetUrl)
  }
}
