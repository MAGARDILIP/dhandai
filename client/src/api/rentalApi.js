import api from "./axiosInstance"

export const getAllRentals = (status) =>
  api.get(`/rentals${status ? `?status=${status}` : ""}`)
export const getDashboard = () => api.get("/rentals/dashboard")
export const getHistory = (params = {}) =>
  api.get("/rentals/history", { params })
export const getUnpaidRentals = () => api.get("/rentals/unpaid")
export const getRentalById = (id) => api.get(`/rentals/${id}`)
export const downloadRentalLedgerPDF = (id, lang = "en") =>
  api.get(`/rentals/${id}/pdf?lang=${lang}`, { responseType: "blob" })
export const createRental = (data) => api.post("/rentals", data)
export const extendRental = (id, payload) =>
  api.put(`/rentals/${id}/extend`, payload)
export const returnRental = (id, data) =>
  api.put(`/rentals/${id}/return`, data)

// Payment sub-routes
export const addPayment = (rentalId, data) =>
  api.post(`/rentals/${rentalId}/payments`, data)
export const removePayment = (rentalId, payId) =>
  api.delete(`/rentals/${rentalId}/payments/${payId}`)
