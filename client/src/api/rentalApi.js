import api from "./axiosInstance"

export const getAllRentals = (status) =>
  api.get(`/rentals${status ? `?status=${status}` : ""}`)
export const getDashboard = () => api.get("/rentals/dashboard")
export const getHistory = (params = {}) =>
  api.get("/rentals/history", { params })
export const getRentalById = (id) => api.get(`/rentals/${id}`)
export const createRental = (data) => api.post("/rentals", data)
export const extendRental = (id, newReturnDate) =>
  api.put(`/rentals/${id}/extend`, { newReturnDate })
export const returnRental = (id, data) =>
  api.put(`/rentals/${id}/return`, data)

// Payment sub-routes
export const addPayment = (rentalId, data) =>
  api.post(`/rentals/${rentalId}/payments`, data)
export const removePayment = (rentalId, payId) =>
  api.delete(`/rentals/${rentalId}/payments/${payId}`)
