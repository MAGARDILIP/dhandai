import api from "./axiosInstance"

export const getMonthlyReport = (month, year) =>
  api.get(`/reports/monthly?month=${month}&year=${year}`)

export const downloadMonthlyCSV = (month, year) =>
  api.get(`/reports/monthly/csv?month=${month}&year=${year}`, {
    responseType: "blob",
  })
