import { Router } from "express"
import { getSettings, updateSettings, addItem, deactivateItem } from "../controllers/settingsController.js"

const router = Router()

router.get("/", getSettings)
router.put("/", updateSettings)
router.post("/items", addItem)
router.patch("/items/:itemId", deactivateItem)

export default router
