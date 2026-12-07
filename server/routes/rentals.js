import { Router } from "express"
import {
  getAllRentals,
  getDashboard,
  getHistory,
  getUnpaidRentals,
  getRentalById,
  getRentalLedgerPDF,
  createRental,
  extendRental,
  returnRental,
} from "../controllers/rentalController.js"
import { addPayment, removePayment } from "../controllers/paymentController.js"

const router = Router()

// Rental routes
router.get("/", getAllRentals)
router.get("/dashboard", getDashboard)
router.get("/history", getHistory)
router.get("/unpaid", getUnpaidRentals)
router.get("/:id/pdf", getRentalLedgerPDF)
router.get("/:id", getRentalById)
router.post("/", createRental)
router.put("/:id/extend", extendRental)
router.put("/:id/return", returnRental)

// Payment sub-routes
router.post("/:id/payments", addPayment)
router.delete("/:id/payments/:payId", removePayment)

export default router
