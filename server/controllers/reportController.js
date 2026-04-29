import Rental from "../models/Rental.js"
import Customer from "../models/Customer.js"
import { getTotalPaid, DEFAULT_ITEMS, getItemName } from "../utils/calculations.js"
import { startOfMonth, endOfMonth, format } from "date-fns"

/**
 * GET /api/reports/monthly?month=&year=
 * Monthly summary JSON report
 */
export async function getMonthlyReport(req, res, next) {
  try {
    const month = parseInt(req.query.month) || new Date().getMonth() + 1 // 1-indexed
    const year = parseInt(req.query.year) || new Date().getFullYear()

    // Create date range for the month
    const monthDate = new Date(year, month - 1, 1)
    const monthStart = startOfMonth(monthDate)
    const monthEnd = endOfMonth(monthDate)

    // All rentals created in this month
    const rentalsCreated = await Rental.find({
      createdAt: { $gte: monthStart, $lte: monthEnd },
    })
      .populate("customerId", "name phone")
      .lean()

    // All rentals returned in this month
    const rentalsReturned = await Rental.find({
      status: "returned",
      actualReturnDate: { $gte: monthStart, $lte: monthEnd },
    })
      .populate("customerId", "name phone")
      .lean()

    // Total earnings = sum of finalAmount for returned rentals this month
    const totalEarnings = rentalsReturned.reduce(
      (sum, r) => sum + (r.finalAmount || 0),
      0
    )

    // Total collected = sum of all payments on rentals returned this month
    const totalCollected = rentalsReturned.reduce(
      (sum, r) => sum + getTotalPaid(r.payments),
      0
    )

    // Item breakdown
    const itemMap = {}
    for (const rental of rentalsReturned) {
      for (const item of rental.items) {
        if (!itemMap[item.itemId]) {
          itemMap[item.itemId] = { itemId: item.itemId, totalQty: 0, totalRevenue: 0 }
        }
        itemMap[item.itemId].totalQty += item.qty
      }
    }

    // Calculate per-item revenue (proportional to qty share of total)
    for (const rental of rentalsReturned) {
      const totalQtyInRental = rental.items.reduce((sum, i) => sum + i.qty, 0)
      for (const item of rental.items) {
        if (itemMap[item.itemId] && totalQtyInRental > 0) {
          const share = item.qty / totalQtyInRental
          itemMap[item.itemId].totalRevenue += (rental.finalAmount || 0) * share
        }
      }
    }

    const itemBreakdown = Object.values(itemMap).map((item) => ({
      ...item,
      totalRevenue: Math.round(item.totalRevenue),
    }))

    // Top customers by business volume
    const customerMap = {}
    for (const rental of [...rentalsCreated, ...rentalsReturned]) {
      const cust = rental.customerId
      if (!cust) continue
      const key = cust._id.toString()
      if (!customerMap[key]) {
        customerMap[key] = {
          name: cust.name,
          phone: cust.phone,
          totalBusiness: 0,
          totalPaid: 0,
        }
      }
    }

    // Use returned rentals for accurate figures
    for (const rental of rentalsReturned) {
      const key = rental.customerId._id.toString()
      if (customerMap[key]) {
        customerMap[key].totalBusiness += rental.finalAmount || 0
        customerMap[key].totalPaid += getTotalPaid(rental.payments)
      }
    }

    const topCustomers = Object.values(customerMap)
      .sort((a, b) => b.totalBusiness - a.totalBusiness)
      .slice(0, 10)

    // New customers this month
    const totalNewCustomers = await Customer.countDocuments({
      createdAt: { $gte: monthStart, $lte: monthEnd },
    })

    res.json({
      success: true,
      data: {
        month,
        year,
        totalRentals: rentalsCreated.length,
        totalReturned: rentalsReturned.length,
        totalEarnings,
        totalCollected,
        totalOutstanding: Math.max(0, totalEarnings - totalCollected),
        totalNewCustomers,
        itemBreakdown,
        topCustomers,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * GET /api/reports/monthly/csv?month=&year=
 * Download monthly report as CSV
 */
export async function getMonthlyCSV(req, res, next) {
  try {
    const month = parseInt(req.query.month) || new Date().getMonth() + 1
    const year = parseInt(req.query.year) || new Date().getFullYear()

    const monthDate = new Date(year, month - 1, 1)
    const monthStart = startOfMonth(monthDate)
    const monthEnd = endOfMonth(monthDate)

    const rentals = await Rental.find({
      $or: [
        { createdAt: { $gte: monthStart, $lte: monthEnd } },
        {
          status: "returned",
          actualReturnDate: { $gte: monthStart, $lte: monthEnd },
        },
      ],
    })
      .populate("customerId", "name phone")
      .sort({ createdAt: 1 })
      .lean()

    // Build CSV
    const headers = [
      "Customer Name",
      "Phone",
      "Items",
      "Start Date",
      "Expected Return",
      "Actual Return",
      "Status",
      "Estimated Amount",
      "Final Amount",
      "Total Paid",
      "Remaining",
    ]

    const rows = rentals.map((r) => {
      const itemsList = r.items
        .map((i) => {
          const item = DEFAULT_ITEMS.find((x) => x.id === i.itemId)
          return `${item ? item.nameEn : i.itemId} x${i.qty}`
        })
        .join("; ")

      const totalPaid = getTotalPaid(r.payments)
      const totalAmount = r.finalAmount || r.estimatedAmount

      return [
        r.customerId?.name || "Unknown",
        r.customerId?.phone || "",
        `"${itemsList}"`,
        format(new Date(r.startDate), "dd/MM/yyyy"),
        format(new Date(r.expectedReturnDate), "dd/MM/yyyy"),
        r.actualReturnDate
          ? format(new Date(r.actualReturnDate), "dd/MM/yyyy")
          : "",
        r.status,
        r.estimatedAmount,
        r.finalAmount || "",
        totalPaid,
        Math.max(0, totalAmount - totalPaid),
      ].join(",")
    })

    const csv = [headers.join(","), ...rows].join("\n")
    const filename = `dhanadai_report_${year}_${String(month).padStart(2, "0")}.csv`

    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`)

    // Add BOM for Excel to recognize UTF-8
    res.send("\uFEFF" + csv)
  } catch (error) {
    next(error)
  }
}
