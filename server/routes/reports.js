import { Router } from "express"
import { getMonthlyReport, getMonthlyCSV } from "../controllers/reportController.js"

const router = Router()

router.get("/monthly", getMonthlyReport)
router.get("/monthly/csv", getMonthlyCSV)

export default router
