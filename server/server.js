import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import { connectDB } from "./config/db.js"
import errorHandler from "./middleware/errorHandler.js"
import authMiddleware from "./middleware/authMiddleware.js"

// Route imports
import authRoutes from "./routes/auth.js"
import customerRoutes from "./routes/customers.js"
import rentalRoutes from "./routes/rentals.js"
import reminderRoutes from "./routes/reminders.js"
import settingsRoutes from "./routes/settings.js"
import reportRoutes from "./routes/reports.js"

// Load env vars
dotenv.config()

const app = express()

// CORS
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  })
)

// Body parsing
app.use(express.json())

// Health check — public
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() })
})

// Auth routes — public (no JWT needed)
app.use("/api/auth", authRoutes)

// Protected routes — require JWT
app.use("/api/customers", authMiddleware, customerRoutes)
app.use("/api/rentals", authMiddleware, rentalRoutes)
app.use("/api/reminders", authMiddleware, reminderRoutes)
app.use("/api/settings", authMiddleware, settingsRoutes)
app.use("/api/reports", authMiddleware, reportRoutes)

// Global error handler
app.use(errorHandler)

// Connect to MongoDB and start server
const PORT = process.env.PORT || 5000

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
    console.log(`Environment: ${process.env.NODE_ENV || "development"}`)
  })

  // Start cron job after DB connection
  import("./jobs/reminderJob.js").then((m) => m.startReminderJob())
})
