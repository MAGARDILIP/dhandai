import https from "https";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FONT_DIR = path.join(__dirname, "fonts");

// Try multiple font sources
const sources = [
  // Mukta font (well-known Devanagari font with static TTFs)
  {
    name: "Regular",
    urls: [
      "https://raw.githubusercontent.com/nicholasgrossman/Mukta/master/fonts/Mukta-Regular.ttf",
      "https://cdn.jsdelivr.net/gh/nicholasgrossman/Mukta/fonts/Mukta-Regular.ttf",
      "https://fonts.gstatic.com/s/mukta/v14/iJWKBXyXfDDVXbnBrXyw023e.ttf",
    ]
  },
  {
    name: "Bold",
    urls: [
      "https://raw.githubusercontent.com/nicholasgrossman/Mukta/master/fonts/Mukta-Bold.ttf",
      "https://cdn.jsdelivr.net/gh/nicholasgrossman/Mukta/fonts/Mukta-Bold.ttf",
      "https://fonts.gstatic.com/s/mukta/v14/iJWHBXyXfDDVXbEOjFma-2HW7ZB_.ttf",
    ]
  }
];

function download(url) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const request = (reqUrl, redirectCount = 0) => {
      if (redirectCount > 5) { reject(new Error("Too many redirects")); return; }
      const lib = https;
      https.get(reqUrl, (response) => {
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          request(response.headers.location, redirectCount + 1);
          return;
        }
        if (response.statusCode !== 200) {
          reject(new Error(`HTTP ${response.statusCode}`));
          return;
        }
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => resolve(Buffer.concat(chunks)));
        response.on("error", reject);
      }).on("error", reject);
    };
    request(url);
  });
}

function isValidFont(buf) {
  if (buf.length < 4) return false;
  const hex = buf.subarray(0, 4).toString("hex");
  // Valid TrueType: 00010000, 'true', OTTO
  return hex === "00010000" || hex === "74727565" || hex === "4f54544f";
}

async function main() {
  if (!fs.existsSync(FONT_DIR)) fs.mkdirSync(FONT_DIR, { recursive: true });

  for (const source of sources) {
    const destName = source.name === "Regular" ? "NotoSansDevanagari-Regular.ttf" : "NotoSansDevanagari-Bold.ttf";
    const dest = path.join(FONT_DIR, destName);
    let success = false;

    for (const url of source.urls) {
      console.log(`⏳ Trying ${source.name}: ${url.substring(0, 60)}...`);
      try {
        const data = await download(url);
        if (isValidFont(data)) {
          fs.writeFileSync(dest, data);
          console.log(`✅ ${destName} — ${data.length} bytes (valid TTF)`);
          success = true;
          break;
        } else {
          console.log(`   ✗ Downloaded but invalid font format`);
        }
      } catch (err) {
        console.log(`   ✗ Failed: ${err.message}`);
      }
    }

    if (!success) {
      console.error(`❌ Could not download ${source.name} font from any source`);
    }
  }
}

main();
