import axios from "axios"

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 45000, // Allow Render free-tier cold starts to finish waking up
})

// Request interceptor: auto-attach JWT
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("dhanadai_token")
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Response interceptor: handle 401 + network errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl = error.config?.url || ""
    const isPublicAuthCall =
      reqUrl.includes("/auth/login") ||
      reqUrl.includes("/auth/setup") ||
      reqUrl.includes("/auth/verify-otp") ||
      reqUrl.includes("/auth/reset-pin") ||
      reqUrl.includes("/auth/forgot-pin")

    if (error.response?.status === 401 && !isPublicAuthCall) {
      // Token expired or invalid — redirect to login, but ONLY if we aren't already on the login page
      localStorage.removeItem("dhanadai_token")
      if (window.location.pathname !== "/login") {
        window.location.href = "/login"
      }
    }
    return Promise.reject(error)
  }
)

export default api
