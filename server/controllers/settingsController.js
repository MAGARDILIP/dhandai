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

    // If itemCatalog is being updated, sync itemRates automatically
    if (updates.itemCatalog) {
      for (const item of updates.itemCatalog) {
        if (!item.itemId || !item.nameEn || typeof item.rate !== "number" || item.rate < 0) {
          return res.status(400).json({
            success: false,
            message: "Each item must have itemId, nameEn, and a non-negative rate",
          })
        }
      }
      // Auto-sync itemRates from catalog
      updates.itemRates = updates.itemCatalog.map((i) => ({
        itemId: i.itemId,
        rate: i.rate,
      }))
    }

    // Legacy: if only itemRates provided (old client), validate
    if (updates.itemRates && !updates.itemCatalog) {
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

/**
 * POST /api/settings/items
 * Add a new item to the catalog
 */
export async function addItem(req, res, next) {
  try {
    const { nameEn, nameMr, nameHi, rate, unit } = req.body

    if (!nameEn || typeof rate !== "number" || rate < 0) {
      return res.status(400).json({
        success: false,
        message: "Item name (English) and a non-negative rate are required",
      })
    }

    // Generate itemId from English name
    const itemId = nameEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")

    const settings = await Settings.getSettings()

    // Check for duplicate
    if (settings.itemCatalog.some((i) => i.itemId === itemId)) {
      return res.status(400).json({
        success: false,
        message: `Item "${nameEn}" already exists`,
      })
    }

    const newItem = {
      itemId,
      nameEn: nameEn.trim(),
      nameMr: (nameMr || nameEn).trim(),
      nameHi: (nameHi || nameEn).trim(),
      rate,
      unit: unit || "pcs",
      active: true,
    }

    settings.itemCatalog.push(newItem)
    settings.itemRates.push({ itemId, rate })
    await settings.save()

    const safeSettings = settings.toObject()
    delete safeSettings.ownerPinHash

    res.json({ success: true, data: safeSettings })
  } catch (error) {
    next(error)
  }
}

/**
 * DELETE /api/settings/items/:itemId
 * Deactivate an item (soft delete — keeps it for old rentals)
 */
export async function deactivateItem(req, res, next) {
  try {
    const { itemId } = req.params
    const settings = await Settings.getSettings()

    const item = settings.itemCatalog.find((i) => i.itemId === itemId)
    if (!item) {
      return res.status(404).json({ success: false, message: "Item not found" })
    }

    item.active = !item.active // toggle active state
    await settings.save()

    const safeSettings = settings.toObject()
    delete safeSettings.ownerPinHash

    res.json({ success: true, data: safeSettings })
  } catch (error) {
    next(error)
  }
}
