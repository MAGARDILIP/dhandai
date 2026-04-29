import { Routes, Route, Navigate } from "react-router-dom"
import { useAuth } from "./context/AuthContext"
import LoginScreen from "./screens/LoginScreen"
import DashboardScreen from "./screens/DashboardScreen"
import CustomersScreen from "./screens/CustomersScreen"
import CustomerProfileScreen from "./screens/CustomerProfileScreen"
import NewRentalScreen from "./screens/NewRentalScreen"
import ActiveRentalsScreen from "./screens/ActiveRentalsScreen"
import HistoryScreen from "./screens/HistoryScreen"
import ReportsScreen from "./screens/ReportsScreen"
import SettingsScreen from "./screens/SettingsScreen"
import TopBar from "./components/layout/TopBar"
import BottomNav from "./components/layout/BottomNav"
import OfflineBanner from "./components/layout/OfflineBanner"

function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="spinner-center" style={{ minHeight: "100dvh" }}>
        <div className="spinner" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return children
}

export default function App() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="spinner-center" style={{ minHeight: "100dvh" }}>
        <div className="spinner" />
      </div>
    )
  }

  return (
    <>
      {isAuthenticated && <TopBar />}
      <OfflineBanner />
      <Routes>
        <Route path="/login" element={<LoginScreen />} />
        <Route path="/" element={<ProtectedRoute><DashboardScreen /></ProtectedRoute>} />
        <Route path="/customers" element={<ProtectedRoute><CustomersScreen /></ProtectedRoute>} />
        <Route path="/customers/:id" element={<ProtectedRoute><CustomerProfileScreen /></ProtectedRoute>} />
        <Route path="/rentals/new" element={<ProtectedRoute><NewRentalScreen /></ProtectedRoute>} />
        <Route path="/rentals/active" element={<ProtectedRoute><ActiveRentalsScreen /></ProtectedRoute>} />
        <Route path="/history" element={<ProtectedRoute><HistoryScreen /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute><ReportsScreen /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsScreen /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {isAuthenticated && <BottomNav />}
    </>
  )
}
