import axios from "axios"

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 10000,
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
    if (error.response?.status === 401) {
      // Token expired or invalid — redirect to login
      localStorage.removeItem("dhanadai_token")
      window.location.href = "/login"
    }
    return Promise.reject(error)
  }
)

export default api
