import api from "./axiosInstance"

export const getSettings = () => api.get("/settings")
export const updateSettings = (data) => api.put("/settings", data)
export const addNewItem = (data) => api.post("/settings/items", data)
export const toggleItem = (itemId) => api.patch(`/settings/items/${itemId}`)
