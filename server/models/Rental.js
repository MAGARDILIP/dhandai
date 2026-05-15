import mongoose from "mongoose"

const paymentSchema = new mongoose.Schema({
  amount: {
    type: Number,
    required: true,
    min: [1, "Payment must be at least ₹1"],
  },
  date: {
    type: Date,
    default: Date.now,
  },
  note: {
    type: String,
    trim: true,
    default: "",
  },
})

const reminderHistorySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["1day", "duedate", "overdue"],
      required: true,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
)

const rentalSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: [true, "Customer is required"],
    },
    items: [
      {
        itemId: {
          type: String,
          required: true,
        },
        qty: {
          type: Number,
          required: true,
          min: [1, "Quantity must be at least 1"],
        },
        returnedQty: {
          type: Number,
          default: 0,
        },
        expectedReturnDate: {
          type: Date,
        },
      },
    ],
    // Track each partial return event
    returnHistory: [
      {
        date: { type: Date, required: true },
        items: [
          {
            itemId: { type: String, required: true },
            qty: { type: Number, required: true },
          },
        ],
        note: { type: String, default: "" },
      },
    ],
    lockedRates: [
      {
        itemId: { type: String, required: true },
        rate: { type: Number, required: true },
      }
    ],
    startDate: {
      type: Date,
      required: [true, "Start date is required"],
    },
    expectedReturnDate: {
      type: Date,
      required: [true, "Expected return date is required"],
    },
    actualReturnDate: {
      type: Date,
      default: null,
    },
    estimatedAmount: {
      type: Number,
      default: 0,
    },
    finalAmount: {
      type: Number,
      default: null,
    },
    advancePayment: {
      type: Number,
      default: 0,
    },
    payments: [paymentSchema],
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["active", "partial", "returned"],
      default: "active",
    },

    // Reminder tracking (WhatsApp)
    lastReminderAt: {
      type: Date,
      default: null,
    },
    reminderHistory: [reminderHistorySchema],
  },
  {
    timestamps: true,
  }
)

// Indexes for efficient queries
rentalSchema.index({ customerId: 1 })
rentalSchema.index({ status: 1, expectedReturnDate: 1 })

const Rental = mongoose.model("Rental", rentalSchema)
export default Rental
