import { Router } from "express"
import {
  getPendingReminders,
  markReminderSent,
  getWhatsAppUrl,
} from "../controllers/reminderController.js"

const router = Router()

router.get("/pending", getPendingReminders)
router.post("/mark-sent/:rentalId", markReminderSent)
router.get("/whatsapp/:rentalId", getWhatsAppUrl)

export default router
