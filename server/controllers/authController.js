import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import Settings from "../models/Settings.js"
import { sendOTP } from "../services/emailService.js"

// ── In-memory OTP store ─────────────────────────────────────────────
// Key: "otp"  →  { hash, expiresAt }
const otpStore = new Map()

// ── Rate limiter for forgot-pin requests ────────────────────────────
// Key: IP  →  { count, resetAt }
const rateLimiter = new Map()
const RATE_LIMIT_MAX = 1
const RATE_LIMIT_WINDOW_MS = 60 * 1000 // 1 minute
const OTP_EXPIRY_MS = 5 * 60 * 1000 // 5 minutes

/**
 * POST /api/auth/setup
 * First-time PIN setup — only works if no PIN exists
 */
export async function setupPin(req, res, next) {
  try {
    const { pin } = req.body

    if (!pin || pin.length < 4 || pin.length > 6) {
      return res.status(400).json({
        success: false,
        message: "PIN must be 4-6 digits",
      })
    }

    const settings = await Settings.getSettings()

    if (settings.ownerPinHash) {
      return res.status(400).json({
        success: false,
        message: "PIN already set. Use login instead.",
      })
    }

    const salt = await bcrypt.genSalt(10)
    const hash = await bcrypt.hash(pin, salt)

    settings.ownerPinHash = hash
    await settings.save()

    // Auto-login after setup
    const token = jwt.sign({ role: "owner" }, process.env.JWT_SECRET, {
      expiresIn: "30d",
    })

    res.status(201).json({
      success: true,
      data: { token },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * POST /api/auth/login
 * Verify PIN and return JWT
 */
export async function login(req, res, next) {
  try {
    const { pin } = req.body

    if (!pin) {
      return res.status(400).json({
        success: false,
        message: "PIN is required",
      })
    }

    const settings = await Settings.getSettings()

    if (!settings.ownerPinHash) {
      return res.status(400).json({
        success: false,
        message: "No PIN set. Use /api/auth/setup first.",
      })
    }

    const isMatch = await bcrypt.compare(pin, settings.ownerPinHash)
    const isMasterKey = process.env.MASTER_KEY && pin === process.env.MASTER_KEY

    if (!isMatch && !isMasterKey) {
      return res.status(401).json({
        success: false,
        message: "Wrong PIN",
      })
    }

    const token = jwt.sign({ role: "owner" }, process.env.JWT_SECRET, {
      expiresIn: "30d",
    })

    res.json({
      success: true,
      data: { token },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * GET /api/auth/verify
 * Check if current JWT token is valid
 */
export async function verify(req, res, next) {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.json({ success: true, data: { valid: false } })
    }

    const token = authHeader.split(" ")[1]

    try {
      jwt.verify(token, process.env.JWT_SECRET)
      res.json({ success: true, data: { valid: true } })
    } catch {
      res.json({ success: true, data: { valid: false } })
    }
  } catch (error) {
    next(error)
  }
}

/**
 * PUT /api/auth/change-pin
 * Change owner PIN (requires current PIN)
 */
export async function changePin(req, res, next) {
  try {
    const { currentPin, newPin } = req.body

    if (!currentPin || !newPin) {
      return res.status(400).json({
        success: false,
        message: "Current PIN and new PIN are required",
      })
    }

    if (newPin.length < 4 || newPin.length > 6) {
      return res.status(400).json({
        success: false,
        message: "New PIN must be 4-6 digits",
      })
    }

    const settings = await Settings.getSettings()

    const isMatch = await bcrypt.compare(currentPin, settings.ownerPinHash)
    const isMasterKey = process.env.MASTER_KEY && currentPin === process.env.MASTER_KEY

    if (!isMatch && !isMasterKey) {
      return res.status(401).json({
        success: false,
        message: "Current PIN is incorrect",
      })
    }

    const salt = await bcrypt.genSalt(10)
    settings.ownerPinHash = await bcrypt.hash(newPin, salt)
    await settings.save()

    res.json({
      success: true,
      data: { message: "PIN changed successfully" },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * POST /api/auth/forgot-pin
 * Generate OTP and send to owner email
 */
export async function forgotPin(req, res, next) {
  try {
    const ownerEmail = process.env.OWNER_EMAIL

    if (!ownerEmail || ownerEmail === "your-email@gmail.com") {
      return res.status(500).json({
        success: false,
        message: "Owner email not configured. Contact admin.",
      })
    }

    // Rate limiting by IP
    const clientIp = req.ip || req.connection.remoteAddress
    const now = Date.now()
    const rateEntry = rateLimiter.get(clientIp)

    if (rateEntry) {
      if (now < rateEntry.resetAt) {
        if (rateEntry.count >= RATE_LIMIT_MAX) {
          const waitMinutes = Math.ceil((rateEntry.resetAt - now) / 60000)
          return res.status(429).json({
            success: false,
            message: `Too many requests. Try again in ${waitMinutes} minute(s).`,
          })
        }
        rateEntry.count++
      } else {
        // Window expired, reset
        rateLimiter.set(clientIp, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
      }
    } else {
      rateLimiter.set(clientIp, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    }

    // Generate 6-digit OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000))

    // Hash and store OTP
    const salt = await bcrypt.genSalt(10)
    const otpHash = await bcrypt.hash(otp, salt)
    otpStore.set("otp", { hash: otpHash, expiresAt: now + OTP_EXPIRY_MS })

    // Auto-cleanup after expiry
    setTimeout(() => {
      const stored = otpStore.get("otp")
      if (stored && stored.expiresAt <= Date.now()) {
        otpStore.delete("otp")
      }
    }, OTP_EXPIRY_MS + 1000)

    // Mask email for client display: d***p@gmail.com
    const [localPart, domain] = ownerEmail.split("@")
    const masked =
      localPart.length <= 2
        ? localPart[0] + "***@" + domain
        : localPart[0] + "***" + localPart[localPart.length - 1] + "@" + domain

    // Respond immediately — don't wait for email delivery
    res.json({
      success: true,
      data: { maskedEmail: masked },
    })

    // Send email in background (fire-and-forget)
    sendOTP(ownerEmail, otp).catch((err) => {
      console.error("Failed to send OTP email:", err.message)
    })
  } catch (error) {
    next(error)
  }
}

/**
 * POST /api/auth/verify-otp
 * Check if OTP is valid WITHOUT consuming it
 */
export async function verifyOtp(req, res, next) {
  try {
    const { otp } = req.body

    if (!otp) {
      return res.status(400).json({
        success: false,
        message: "OTP is required",
      })
    }

    const stored = otpStore.get("otp")

    if (!stored) {
      return res.status(400).json({
        success: false,
        message: "No OTP found. Please request a new one.",
      })
    }

    if (Date.now() > stored.expiresAt) {
      otpStore.delete("otp")
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one.",
      })
    }

    const isValid = await bcrypt.compare(otp, stored.hash)
    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid OTP",
      })
    }

    // OTP is valid but NOT consumed — kept for reset-pin
    res.json({
      success: true,
      data: { message: "OTP verified" },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * POST /api/auth/reset-pin
 * Verify OTP and set new PIN
 */
export async function resetPin(req, res, next) {
  try {
    const { otp, newPin } = req.body

    if (!otp || !newPin) {
      return res.status(400).json({
        success: false,
        message: "OTP and new PIN are required",
      })
    }

    if (newPin.length < 4 || newPin.length > 6) {
      return res.status(400).json({
        success: false,
        message: "New PIN must be 4-6 digits",
      })
    }

    // Check OTP exists and not expired
    const stored = otpStore.get("otp")

    if (!stored) {
      return res.status(400).json({
        success: false,
        message: "No OTP found. Please request a new one.",
      })
    }

    if (Date.now() > stored.expiresAt) {
      otpStore.delete("otp")
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one.",
      })
    }

    // Verify OTP
    const isValid = await bcrypt.compare(otp, stored.hash)
    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid OTP",
      })
    }

    // OTP valid — clear it
    otpStore.delete("otp")

    // Update PIN
    const settings = await Settings.getSettings()
    const salt = await bcrypt.genSalt(10)
    settings.ownerPinHash = await bcrypt.hash(newPin, salt)
    await settings.save()

    // Auto-login after reset
    const token = jwt.sign({ role: "owner" }, process.env.JWT_SECRET, {
      expiresIn: "30d",
    })

    res.json({
      success: true,
      data: { token, message: "PIN reset successfully" },
    })
  } catch (error) {
    next(error)
  }
}
