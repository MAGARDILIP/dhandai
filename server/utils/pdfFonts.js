import { fileURLToPath } from "url"
import path from "path"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const FONT_DIR = path.join(__dirname, "..", "fonts")

/**
 * Register bundled Devanagari-capable TTF fonts on a PDFKit document,
 * falling back to built-in Helvetica if font files are unavailable.
 */
export function registerPdfFonts(doc) {
  let fontMain = "Helvetica"
  let fontBold = "Helvetica-Bold"
  try {
    doc.registerFont("Deva", path.join(FONT_DIR, "NotoSansDevanagari-Regular.ttf"))
    doc.registerFont("DevaBold", path.join(FONT_DIR, "NotoSansDevanagari-Bold.ttf"))
    fontMain = "Deva"
    fontBold = "DevaBold"
  } catch {
    // Fallback to built-in Helvetica if fonts are missing
  }
  return { fontMain, fontBold }
}
