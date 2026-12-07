/**
 * Trigger a reliable file download from a Blob across desktop, mobile Chrome, and PWAs.
 * Attaches the anchor to document.body and delays object URL revocation so mobile
 * download managers can finish reading the blob before cleanup.
 */
export function downloadBlob(data, mimeType, filename) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType })
  const url = window.URL.createObjectURL(blob)

  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.style.display = "none"
  document.body.appendChild(link)
  link.click()
  link.remove()

  setTimeout(() => {
    window.URL.revokeObjectURL(url)
  }, 60000)
}
