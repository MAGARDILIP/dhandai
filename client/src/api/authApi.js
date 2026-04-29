import api from "./axiosInstance"

export const setupPin = (pin) => api.post("/auth/setup", { pin })
export const login = (pin) => api.post("/auth/login", { pin })
export const verifyToken = () => api.get("/auth/verify")
export const changePin = (currentPin, newPin) =>
  api.put("/auth/change-pin", { currentPin, newPin })
