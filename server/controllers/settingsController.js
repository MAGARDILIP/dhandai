import Settings from "../models/Settings.js"

/**
 * GET /api/settings
 * Get current settings (singleton)
 */
export async function getSettings(req, res, next) {
  try {
    const settings = await Settings.getSettings()

    // Don't expose sensitive fields to client
    const safeSettings = settings.toObject()
    delete safeSettings.ownerPinHash

    res.json({
      success: true,
      data: safeSettings,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * PUT /api/settings
 * Update settings — any fields
 */
export async function updateSettings(req, res, next) {
  try {
    const updates = req.body

    // Validate itemRates if provided
    if (updates.itemRates) {
      for (const rate of updates.itemRates) {
        if (!rate.itemId || typeof rate.rate !== "number" || rate.rate < 0) {
          return res.status(400).json({
            success: false,
            message: "Invalid item rate — each rate must have itemId and a non-negative rate",
          })
        }
      }
    }

    // Don't allow updating ownerPinHash through settings endpoint
    delete updates.ownerPinHash

    const settings = await Settings.findOneAndUpdate(
      {},
      { $set: updates },
      { new: true, upsert: true, runValidators: true }
    )

    // Return safe settings
    const safeSettings = settings.toObject()
    delete safeSettings.ownerPinHash

    res.json({
      success: true,
      data: safeSettings,
    })
  } catch (error) {
    next(error)
  }
}
