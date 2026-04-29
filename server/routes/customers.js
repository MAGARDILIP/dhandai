import { Router } from "express"
import {
  getAllCustomers,
  searchCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from "../controllers/customerController.js"

const router = Router()

router.get("/", getAllCustomers)
router.get("/search", searchCustomers)
router.get("/:id", getCustomerById)
router.post("/", createCustomer)
router.put("/:id", updateCustomer)
router.delete("/:id", deleteCustomer)

export default router
