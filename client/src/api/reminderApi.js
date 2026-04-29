import api from "./axiosInstance"

export const getPendingReminders = () => api.get("/reminders/pending")
export const markReminderSent = (rentalId) =>
  api.post(`/reminders/mark-sent/${rentalId}`)
export const getWhatsAppUrl = (rentalId, lang = "mr") =>
  api.get(`/reminders/whatsapp/${rentalId}?lang=${lang}`)
