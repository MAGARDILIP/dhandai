import { createContext, useContext, useState, useEffect, useCallback } from "react"
import { login as loginApi, setupPin as setupPinApi, verifyToken } from "../api/authApi"

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isFirstTime, setIsFirstTime] = useState(false)

  // Check token on mount
  useEffect(() => {
    checkAuth()
  }, [])

  const checkAuth = async () => {
    const token = localStorage.getItem("dhanadai_token")
    if (!token) {
      setIsAuthenticated(false)
      setIsLoading(false)
      return
    }

    try {
      const res = await verifyToken()
      if (res.data.data.valid) {
        setIsAuthenticated(true)
      } else {
        localStorage.removeItem("dhanadai_token")
        setIsAuthenticated(false)
      }
    } catch {
      localStorage.removeItem("dhanadai_token")
      setIsAuthenticated(false)
    }
    setIsLoading(false)
  }

  const login = useCallback(async (pin) => {
    const res = await loginApi(pin)
    const token = res.data.data.token
    localStorage.setItem("dhanadai_token", token)
    setIsAuthenticated(true)
    return res.data
  }, [])

  const setup = useCallback(async (pin) => {
    const res = await setupPinApi(pin)
    const token = res.data.data.token
    localStorage.setItem("dhanadai_token", token)
    setIsAuthenticated(true)
    setIsFirstTime(false)
    return res.data
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem("dhanadai_token")
    setIsAuthenticated(false)
  }, [])

  return (
    <AuthContext.Provider
      value={{ isAuthenticated, isLoading, isFirstTime, login, setup, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return context
}
