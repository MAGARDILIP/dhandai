import { useState, useEffect, useCallback, createContext, useContext } from "react"

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const show = useCallback((message, type = "success", duration = 3000) => {
    const id = Date.now()
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, duration)
  }, [])

  const success = useCallback((msg) => show(msg, "success"), [show])
  const error = useCallback((msg) => show(msg, "error"), [show])

  return (
    <ToastContext.Provider value={{ show, success, error }}>
      {children}
      <div style={{ position: "fixed", top: "0.75rem", left: "50%", transform: "translateX(-50%)", zIndex: 9999, display: "flex", flexDirection: "column", gap: "0.5rem", width: "calc(100% - 2rem)", maxWidth: "24rem" }}>
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast toast-${t.type}`}
            onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
            style={{ cursor: "pointer" }}
          >
            {t.type === "success" ? "✅ " : "❌ "}{t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error("useToast must be used within ToastProvider")
  return context
}
