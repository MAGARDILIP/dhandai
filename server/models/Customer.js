import mongoose from "mongoose"

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Customer name is required"],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      unique: true,
      validate: {
        validator: function (v) {
          return /^\d{10}$/.test(v)
        },
        message: "Phone number must be exactly 10 digits",
      },
    },
  },
  {
    timestamps: true,
  }
)

// Indexes — phone unique index is auto-created by unique: true on schema
customerSchema.index({ name: "text" })

const Customer = mongoose.model("Customer", customerSchema)
export default Customer
