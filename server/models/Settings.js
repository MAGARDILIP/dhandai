import mongoose from "mongoose"
import { DEFAULT_ITEMS } from "../utils/calculations.js"

const itemRateSchema = new mongoose.Schema(
  {
    itemId: {
      type: String,
      required: true,
    },
    rate: {
      type: Number,
      required: true,
      min: [0, "Rate cannot be negative"],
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
    itemRates: {
      type: [itemRateSchema],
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
  return settings
}

const Settings = mongoose.model("Settings", settingsSchema)
export default Settings
