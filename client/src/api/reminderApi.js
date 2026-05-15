import api from "./axiosInstance"

export const getPendingReminders = () => api.get("/reminders/pending")
export const markReminderSent = (rentalId) =>
  api.post(`/reminders/mark-sent/${rentalId}`)
export const getWhatsAppUrl = (rentalId) =>
  api.get(`/reminders/whatsapp/${rentalId}`)
