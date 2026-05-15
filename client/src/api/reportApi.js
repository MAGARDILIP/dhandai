import api from "./axiosInstance"

export const getMonthlyReport = (month, year) =>
  api.get(`/reports/monthly?month=${month}&year=${year}`)

export const downloadMonthlyPDF = (month, year, lang = "en") =>
  api.get(`/reports/monthly/pdf?month=${month}&year=${year}&lang=${lang}`, {
    responseType: "blob",
  })
