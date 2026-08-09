import mongoose from "mongoose";
import dotenv from "dotenv";
import Customer from "./models/Customer.js";
import Rental from "./models/Rental.js";
import Settings from "./models/Settings.js";
import { DEFAULT_ITEMS } from "./utils/calculations.js";
import { subDays, addDays } from "date-fns";

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI;

// Locked rates — snapshot of item rates at rental creation time
const LOCKED_RATES = DEFAULT_ITEMS.map((item) => ({
  itemId: item.id,
  rate: item.defaultRate,
}));

const seedData = async () => {
  if (!MONGODB_URI) {
    console.error("❌ MONGODB_URI is missing in .env");
    process.exit(1);
  }

  try {
    console.log("⏳ Connecting to MongoDB...");
    await mongoose.connect(MONGODB_URI);
    console.log("✅ Connected to MongoDB");

    console.log("⏳ Clearing old sample data...");
    await Customer.deleteMany({});
    await Rental.deleteMany({});
    
    // Ensure settings exist
    await Settings.getSettings();

    console.log("⏳ Inserting sample Customers...");
    const customers = await Customer.insertMany([
      { name: "रमेश पाटील (Ramesh Patil)", phone: "9876543210" },
      { name: "सुनील देशमुख (Sunil Deshmukh)", phone: "9876543211" },
      { name: "प्रकाश कदम (Prakash Kadam)", phone: "9876543212" },
      { name: "गणेश शिंदे (Ganesh Shinde)", phone: "9876543213" },
      { name: "अमित जोशी (Amit Joshi)", phone: "9876543214" },
      { name: "विजय मोरे (Vijay More)", phone: "9876543215" },
      { name: "संजय जाधव (Sanjay Jadhav)", phone: "9876543216" },
      { name: "राहुल पवार (Rahul Pawar)", phone: "9876543217" },
    ]);

    const today = new Date();

    console.log("⏳ Inserting sample Rentals...");
    const rentals = [
      // ===================== ACTIVE RENTALS =====================

      // 1. Active Rental — Ramesh (Started 5 days ago, due in 2 days)
      {
        customerId: customers[0]._id,
        status: "active",
        startDate: subDays(today, 5),
        expectedReturnDate: addDays(today, 2),
        lockedRates: LOCKED_RATES,
        items: [
          { itemId: "plate_2x3", qty: 50, returnedQty: 0, expectedReturnDate: addDays(today, 2) },
          { itemId: "jack", qty: 20, returnedQty: 0, expectedReturnDate: addDays(today, 2) }
        ],
        advancePayment: 500,
        payments: [{ amount: 500, date: subDays(today, 5), note: "Advance Cash" }],
        estimatedAmount: 1120,
        notes: "Site: Kothrud, Pune",
      },

      // 2. Overdue Rental — Sunil (Started 10 days ago, due 3 days ago)
      {
        customerId: customers[1]._id,
        status: "active",
        startDate: subDays(today, 10),
        expectedReturnDate: subDays(today, 3),
        lockedRates: LOCKED_RATES,
        items: [
          { itemId: "chavi", qty: 100, returnedQty: 0, expectedReturnDate: subDays(today, 3) }
        ],
        advancePayment: 0,
        payments: [],
        estimatedAmount: 4000,
        notes: "Urgent site work — Baner",
      },

      // 3. Active — Amit (Started 3 days ago, due in 10 days)
      {
        customerId: customers[4]._id,
        status: "active",
        startDate: subDays(today, 3),
        expectedReturnDate: addDays(today, 10),
        lockedRates: LOCKED_RATES,
        items: [
          { itemId: "plate_15x3", qty: 30, returnedQty: 0, expectedReturnDate: addDays(today, 10) },
          { itemId: "plate_9x3", qty: 25, returnedQty: 0, expectedReturnDate: addDays(today, 10) },
          { itemId: "jack", qty: 15, returnedQty: 0, expectedReturnDate: addDays(today, 10) },
        ],
        advancePayment: 2000,
        payments: [{ amount: 2000, date: subDays(today, 3), note: "Cash Advance" }],
        estimatedAmount: 2015, // (30*2 + 25*2 + 15*3) * 13 = (60+50+45)*13 = 155*13 = 2015
        notes: "Site: Wakad, 2nd Floor Slab",
      },

      // ===================== PARTIAL RETURNS =====================

      // 4. Partially Returned — Prakash (Started 15 days ago, half returned 5 days ago)
      {
        customerId: customers[2]._id,
        status: "partial",
        startDate: subDays(today, 15),
        expectedReturnDate: addDays(today, 5),
        lockedRates: LOCKED_RATES,
        items: [
          { itemId: "plate_18x3", qty: 40, returnedQty: 20, expectedReturnDate: addDays(today, 5) }
        ],
        returnHistory: [
          {
            date: subDays(today, 5),
            items: [{ itemId: "plate_18x3", qty: 20 }],
            note: "First floor slab completed"
          }
        ],
        advancePayment: 1000,
        payments: [{ amount: 1000, date: subDays(today, 15), note: "GPay" }],
        estimatedAmount: 1200,
        finalAmount: 1200,
        notes: "Site: Hinjewadi Phase 1",
      },

      // ===================== FULLY RETURNED & SETTLED =====================

      // 5. Fully Returned — Ganesh (Started 8 days ago, returned yesterday)
      // 1 damas × ₹1000 × 7 days = ₹7,000. Fully paid.
      {
        customerId: customers[3]._id,
        status: "returned",
        startDate: subDays(today, 8),
        expectedReturnDate: subDays(today, 1),
        actualReturnDate: subDays(today, 1),
        lockedRates: LOCKED_RATES,
        items: [
          { itemId: "damas", qty: 1, returnedQty: 1, expectedReturnDate: subDays(today, 1) }
        ],
        returnHistory: [
          {
            date: subDays(today, 1),
            items: [{ itemId: "damas", qty: 1 }],
            note: "Machine returned in good condition"
          }
        ],
        advancePayment: 2000,
        payments: [
          { amount: 2000, date: subDays(today, 8), note: "Advance" },
          { amount: 5000, date: subDays(today, 1), note: "Final Settlement — Cash" }
        ],
        estimatedAmount: 7000,
        finalAmount: 7000,
        notes: "Daily rent basis",
      },

      // 6. Fully Returned — Vijay (Started 20 days ago, returned 5 days ago)
      // 60 plate_12x3 × ₹2 × 15 days = ₹1,800. 10 jack × ₹3 × 15 days = ₹450. Total = ₹2,250. Fully paid.
      {
        customerId: customers[5]._id,
        status: "returned",
        startDate: subDays(today, 20),
        expectedReturnDate: subDays(today, 6),
        actualReturnDate: subDays(today, 5),
        lockedRates: LOCKED_RATES,
        items: [
          { itemId: "plate_12x3", qty: 60, returnedQty: 60, expectedReturnDate: subDays(today, 6) },
          { itemId: "jack", qty: 10, returnedQty: 10, expectedReturnDate: subDays(today, 6) }
        ],
        returnHistory: [
          {
            date: subDays(today, 5),
            items: [
              { itemId: "plate_12x3", qty: 60 },
              { itemId: "jack", qty: 10 }
            ],
            note: "All items returned, verified count"
          }
        ],
        advancePayment: 500,
        payments: [
          { amount: 500, date: subDays(today, 20), note: "Advance — Cash" },
          { amount: 1000, date: subDays(today, 10), note: "Partial Payment — GPay" },
          { amount: 750, date: subDays(today, 5), note: "Final Settlement — Cash" }
        ],
        estimatedAmount: 2250,
        finalAmount: 2250,
        notes: "Site: Pimpri, Ground Floor",
      },

      // 7. Fully Returned — Sanjay (Started 25 days ago, returned 10 days ago)
      // 80 plate_2x3 × ₹2 × 15 days = ₹2,400. 1 damas × ₹1000 × 15 days = ₹15,000. Total = ₹17,400.
      // Paid: 5000 + 5000 + 7400 = ₹17,400. Fully paid.
      {
        customerId: customers[6]._id,
        status: "returned",
        startDate: subDays(today, 25),
        expectedReturnDate: subDays(today, 11),
        actualReturnDate: subDays(today, 10),
        lockedRates: LOCKED_RATES,
        items: [
          { itemId: "plate_2x3", qty: 80, returnedQty: 80, expectedReturnDate: subDays(today, 11) },
          { itemId: "damas", qty: 1, returnedQty: 1, expectedReturnDate: subDays(today, 11) }
        ],
        returnHistory: [
          {
            date: subDays(today, 10),
            items: [
              { itemId: "plate_2x3", qty: 80 },
              { itemId: "damas", qty: 1 }
            ],
            note: "All returned — site work complete"
          }
        ],
        advancePayment: 5000,
        payments: [
          { amount: 5000, date: subDays(today, 25), note: "Advance — Cash" },
          { amount: 5000, date: subDays(today, 15), note: "Mid Payment — GPay" },
          { amount: 7400, date: subDays(today, 10), note: "Final Settlement — Bank Transfer" }
        ],
        estimatedAmount: 17400,
        finalAmount: 17400,
        notes: "Site: Chinchwad, Commercial Building",
      },

      // 8. Fully Returned — Rahul (Partial returns, Started 18 days ago, fully returned 2 days ago)
      // 50 chavi × ₹4. First batch: 30 returned on day 8 → 30*4*8 = 960. Second batch: 20 returned on day 16 → 20*4*16 = 1280.
      // Total = ₹2,240. Paid: 1000 + 1240 = ₹2,240. Fully paid.
      {
        customerId: customers[7]._id,
        status: "returned",
        startDate: subDays(today, 18),
        expectedReturnDate: subDays(today, 4),
        actualReturnDate: subDays(today, 2),
        lockedRates: LOCKED_RATES,
        items: [
          { itemId: "chavi", qty: 50, returnedQty: 50, expectedReturnDate: subDays(today, 4) }
        ],
        returnHistory: [
          {
            date: subDays(today, 10),
            items: [{ itemId: "chavi", qty: 30 }],
            note: "First batch returned — ground floor done"
          },
          {
            date: subDays(today, 2),
            items: [{ itemId: "chavi", qty: 20 }],
            note: "Remaining returned — project complete"
          }
        ],
        advancePayment: 1000,
        payments: [
          { amount: 1000, date: subDays(today, 18), note: "Advance — Cash" },
          { amount: 1240, date: subDays(today, 2), note: "Final Settlement — GPay" }
        ],
        estimatedAmount: 2240,
        finalAmount: 2240,
        notes: "Site: Hadapsar, Residential",
      },

      // 9. Returned but UNPAID — Sunil's old rental (Shows he has history + owes money)
      // 20 plate_9x3 × ₹2 × 5 days = ₹200. Paid: ₹0.
      {
        customerId: customers[1]._id,
        status: "returned",
        startDate: subDays(today, 30),
        expectedReturnDate: subDays(today, 26),
        actualReturnDate: subDays(today, 25),
        lockedRates: LOCKED_RATES,
        items: [
          { itemId: "plate_9x3", qty: 20, returnedQty: 20, expectedReturnDate: subDays(today, 26) }
        ],
        returnHistory: [
          {
            date: subDays(today, 25),
            items: [{ itemId: "plate_9x3", qty: 20 }],
            note: "Returned"
          }
        ],
        advancePayment: 0,
        payments: [],
        estimatedAmount: 200,
        finalAmount: 200,
        notes: "Small order — Balewadi",
      },
    ];

    await Rental.insertMany(rentals);
    console.log(`✅ ${customers.length} Customers + ${rentals.length} Rentals inserted!`);
    console.log("");
    console.log("📊 Data Summary:");
    console.log("   Active:   3 rentals (Ramesh, Sunil, Amit)");
    console.log("   Partial:  1 rental  (Prakash — 20/40 plates returned)");
    console.log("   Returned: 5 rentals (Ganesh, Vijay, Sanjay, Rahul, Sunil-old)");
    console.log("   ──────────────────────");
    console.log("   Total:    9 rentals across 8 customers");
    
    process.exit(0);
  } catch (error) {
    console.error("❌ Error seeding data:", error);
    process.exit(1);
  }
};

seedData();
