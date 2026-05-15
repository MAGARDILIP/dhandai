import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import Settings from "../models/Settings.js"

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
