import Customer from "../models/Customer.js"
import Rental from "../models/Rental.js"
import { getTotalPaid } from "../utils/calculations.js"

/**
 * GET /api/customers
 * All customers with computed stats (activeRentals, totalBusiness, totalPaid, etc.)
 */
export async function getAllCustomers(req, res, next) {
  try {
    const customers = await Customer.find().sort({ name: 1 }).lean()

    // Get rental stats for each customer
    const customerStats = await Promise.all(
      customers.map(async (customer) => {
        const rentals = await Rental.find({ customerId: customer._id }).lean()

        const activeRentals = rentals.filter((r) => r.status === "active").length
        const totalRentals = rentals.length

        const totalBusiness = rentals.reduce((sum, r) => {
          return sum + (r.finalAmount || r.estimatedAmount || 0)
        }, 0)

        const totalPaid = rentals.reduce((sum, r) => {
          return sum + getTotalPaid(r.payments)
        }, 0)

        const totalRemaining = Math.max(0, totalBusiness - totalPaid)

        const lastRental = rentals
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]

        return {
          ...customer,
          activeRentals,
          totalRentals,
          totalBusiness,
          totalPaid,
          totalRemaining,
          lastRentalDate: lastRental ? lastRental.createdAt : null,
        }
      })
    )

    res.json({ success: true, data: customerStats })
  } catch (error) {
    next(error)
  }
}

/**
 * GET /api/customers/search?q=
 * Search by name (text) or phone (regex)
 */
export async function searchCustomers(req, res, next) {
  try {
    const { q } = req.query

    if (!q || q.trim().length === 0) {
      return res.json({ success: true, data: [] })
    }

    const query = q.trim()

    // If query looks like a number, search by phone
    const isPhoneSearch = /^\d+$/.test(query)

    let customers
    if (isPhoneSearch) {
      customers = await Customer.find({
        phone: { $regex: query, $options: "i" },
      }).lean()
    } else {
      // Text search on name
      customers = await Customer.find({
        name: { $regex: query, $options: "i" },
      }).lean()
    }

    res.json({ success: true, data: customers })
  } catch (error) {
    next(error)
  }
}

/**
 * GET /api/customers/:id
 * Single customer profile with full rental history
 */
export async function getCustomerById(req, res, next) {
  try {
    const customer = await Customer.findById(req.params.id).lean()

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      })
    }

    const rentals = await Rental.find({ customerId: customer._id })
      .sort({ createdAt: -1 })
      .lean()

    const totalBusiness = rentals.reduce((sum, r) => {
      return sum + (r.finalAmount || r.estimatedAmount || 0)
    }, 0)

    const totalPaid = rentals.reduce((sum, r) => {
      return sum + getTotalPaid(r.payments)
    }, 0)

    res.json({
      success: true,
      data: {
        ...customer,
        rentals,
        totalBusiness,
        totalPaid,
        totalRemaining: Math.max(0, totalBusiness - totalPaid),
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * POST /api/customers
 * Create new customer — checks for duplicate phone
 */
export async function createCustomer(req, res, next) {
  try {
    const { name, phone } = req.body

    // Check duplicate phone
    const existing = await Customer.findOne({ phone })
    if (existing) {
      return res.status(400).json({
        success: false,
        message: "Phone number already exists",
        field: "phone",
      })
    }

    const customer = await Customer.create({ name, phone })

    res.status(201).json({
      success: true,
      data: customer,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * PUT /api/customers/:id
 * Update customer — checks duplicate phone if changed
 */
export async function updateCustomer(req, res, next) {
  try {
    const { name, phone } = req.body
    const customer = await Customer.findById(req.params.id)

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      })
    }

    // If phone changed, check for duplicates
    if (phone && phone !== customer.phone) {
      const existing = await Customer.findOne({ phone })
      if (existing) {
        return res.status(400).json({
          success: false,
          message: "Phone number already exists",
          field: "phone",
        })
      }
    }

    if (name) customer.name = name
    if (phone) customer.phone = phone

    await customer.save()

    res.json({
      success: true,
      data: customer,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * DELETE /api/customers/:id
 * Delete customer — blocked if active rentals exist
 */
export async function deleteCustomer(req, res, next) {
  try {
    const customer = await Customer.findById(req.params.id)

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      })
    }

    // Check for active rentals
    const activeCount = await Rental.countDocuments({
      customerId: customer._id,
      status: "active",
    })

    if (activeCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete — ${activeCount} active rental(s) exist`,
        reason: "active_rentals",
        count: activeCount,
      })
    }

    // Check for any rental history (returned rentals)
    const historyCount = await Rental.countDocuments({
      customerId: customer._id,
    })

    if (historyCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete — customer has ${historyCount} rental record(s). Data is needed for history.`,
        reason: "has_history",
        count: historyCount,
      })
    }

    await Customer.findByIdAndDelete(req.params.id)

    res.json({
      success: true,
      data: { message: "Customer deleted" },
    })
  } catch (error) {
    next(error)
  }
}
