import cron from "node-cron"
import { runDailyReminders } from "../controllers/reminderController.js"

/**
 * Schedule daily reminder check at 9:00 AM IST
 * This logs which rentals need attention — owner sees alerts on dashboard
 */
export function startReminderJob() {
  // 9:00 AM IST = 3:30 AM UTC
  cron.schedule(
    "0 9 * * *",
    async () => {
      console.log("[CRON] Running daily reminder check...")
      try {
        const result = await runDailyReminders()
        console.log("[CRON] Result:", JSON.stringify(result))
      } catch (error) {
        console.error("[CRON] Error:", error.message)
      }
    },
    {
      timezone: "Asia/Kolkata",
    }
  )

  console.log("[CRON] Daily reminder check scheduled for 9:00 AM IST")
}
