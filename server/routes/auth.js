import { Router } from "express"
import { setupPin, login, verify, changePin } from "../controllers/authController.js"
import authMiddleware from "../middleware/authMiddleware.js"

const router = Router()

// Public routes — no JWT needed
router.post("/setup", setupPin)
router.post("/login", login)
router.get("/verify", verify)

// Protected — requires JWT
router.put("/change-pin", authMiddleware, changePin)

export default router
