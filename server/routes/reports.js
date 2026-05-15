import { Router } from "express"
import { getMonthlyReport, getMonthlyPDF } from "../controllers/reportController.js"

const router = Router()

router.get("/monthly", getMonthlyReport)
router.get("/monthly/pdf", getMonthlyPDF)

export default router
