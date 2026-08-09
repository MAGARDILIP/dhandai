# Dhandai Rental Management System

Welcome to my project! Dhandai is a web application I built to help manage a local rental business. It keeps track of rented items, customer payments, and generates monthly reports.

## 🔗 Live Links
- **Frontend (Live Website):** [https://dhanadai.vercel.app](https://dhanadai.vercel.app)
- **Backend API:** [https://dhandai.onrender.com](https://dhandai.onrender.com)

## 💡 Why I Built This
I built this project to solve a real-world problem: keeping track of who rented what items and how much money they need to pay. Managing this on paper is difficult, so I created this system to make the process digital, fast, and easy to manage.

## ✨ Features
- **Dashboard:** See total rentals, total income, and overdue items at a glance.
- **Manage Inventory:** Add and track items given on rent (like plates, jacks, machines, etc.).
- **Customer Ledger:** Keep a clear record of customer accounts, showing what they paid and what is pending.
- **PDF Reports:** Generate and download monthly reports. I even added support for Marathi/Hindi fonts in the PDF so local names (like customer names) render correctly!

## 🛠️ Tech Stack
- **Frontend:** React.js, Vite (Deployed on Vercel)
- **Backend:** Node.js, Express (Deployed on Render)
- **Database:** MongoDB (MongoDB Atlas)
- **PDF Generation:** PDFKit

## 🚀 How to Run Locally

If you want to run this project on your computer, follow these steps:

1. Clone the repository:
   ```bash
   git clone https://github.com/MAGARDILIP/dhandai.git
   ```

2. Setup Backend:
   ```bash
   cd server
   npm install
   npm run dev
   ```

3. Setup Frontend:
   ```bash
   cd client
   npm install
   npm run dev
   ```

*Note: You will need to create your own `.env` files in both the client and server folders for the database connection and API URLs to work locally.*
