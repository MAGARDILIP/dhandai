import { Router } from "express"
import { setupPin, login, verify, changePin, forgotPin, verifyOtp, resetPin } from "../controllers/authController.js"
import authMiddleware from "../middleware/authMiddleware.js"

const router = Router()

// Public routes — no JWT needed
router.post("/setup", setupPin)
router.post("/login", login)
router.get("/verify", verify)
router.post("/forgot-pin", forgotPin)
router.post("/verify-otp", verifyOtp)
router.post("/reset-pin", resetPin)

// Protected — requires JWT
router.put("/change-pin", authMiddleware, changePin)

export default router
