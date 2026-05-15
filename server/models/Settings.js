import mongoose from "mongoose"
import { DEFAULT_ITEMS } from "../utils/calculations.js"

const itemCatalogSchema = new mongoose.Schema(
  {
    itemId: {
      type: String,
      required: true,
    },
    nameEn: {
      type: String,
      required: true,
      trim: true,
    },
    nameMr: {
      type: String,
      default: "",
      trim: true,
    },
    nameHi: {
      type: String,
      default: "",
      trim: true,
    },
    rate: {
      type: Number,
      required: true,
      min: [0, "Rate cannot be negative"],
    },
    unit: {
      type: String,
      default: "pcs",
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
)

const settingsSchema = new mongoose.Schema(
  {
    ownerPinHash: {
      type: String,
      default: null,
    },
    language: {
      type: String,
      enum: ["mr", "hi", "en"],
      default: "mr",
    },
    businessName: {
      type: String,
      default: "धनदाई",
      trim: true,
    },
    ownerPhone: {
      type: String,
      default: "",
    },
    // Full item catalog (replaces old itemRates)
    itemCatalog: {
      type: [itemCatalogSchema],
      default: () =>
        DEFAULT_ITEMS.map((item) => ({
          itemId: item.id,
          nameEn: item.nameEn,
          nameMr: item.nameMr || "",
          nameHi: item.nameHi || "",
          rate: item.defaultRate,
          unit: item.unit || "pcs",
          active: true,
        })),
    },
    // Keep itemRates for backward compat (will be synced from itemCatalog)
    itemRates: {
      type: [
        {
          itemId: { type: String, required: true },
          rate: { type: Number, required: true, min: 0 },
        },
      ],
      default: () =>
        DEFAULT_ITEMS.map((item) => ({
          itemId: item.id,
          rate: item.defaultRate,
        })),
    },
    reminderDaysBefore: {
      type: [Number],
      default: [1],
    },
    reminderTime: {
      type: String,
      default: "09:00",
    },

  },
  {
    timestamps: true,
  }
)

// Helper: always get or create the singleton settings document
settingsSchema.statics.getSettings = async function () {
  let settings = await this.findOne()
  if (!settings) {
    settings = await this.create({})
  }

  // Migration: if itemCatalog is empty but itemRates exist, seed it
  if (!settings.itemCatalog || settings.itemCatalog.length === 0) {
    const catalog = DEFAULT_ITEMS.map((item) => {
      const rateEntry = settings.itemRates?.find((r) => r.itemId === item.id)
      return {
        itemId: item.id,
        nameEn: item.nameEn,
        nameMr: item.nameMr || "",
        nameHi: item.nameHi || "",
        rate: rateEntry ? rateEntry.rate : item.defaultRate,
        unit: item.unit || "pcs",
        active: true,
      }
    })
    settings.itemCatalog = catalog
    await settings.save()
  }

  return settings
}

const Settings = mongoose.model("Settings", settingsSchema)
export default Settings
