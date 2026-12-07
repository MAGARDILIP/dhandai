import api from "./axiosInstance"

export const pingHealth = () => api.get("/health")
export const setupPin = (pin) => api.post("/auth/setup", { pin })
export const login = (pin) => api.post("/auth/login", { pin })
export const verifyToken = () => api.get("/auth/verify")
export const changePin = (currentPin, newPin) =>
  api.put("/auth/change-pin", { currentPin, newPin })
export const forgotPin = () => api.post("/auth/forgot-pin")
export const verifyOtp = (otp) => api.post("/auth/verify-otp", { otp })
export const resetPin = (otp, newPin) =>
  api.post("/auth/reset-pin", { otp, newPin })
