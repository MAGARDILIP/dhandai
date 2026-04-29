import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { useLanguage } from "../context/LanguageContext"
import { Lock, Eye, EyeOff } from "lucide-react"

export default function LoginScreen() {
  const { login, setup, isAuthenticated } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [pin, setPin] = useState("")
  const [showPin, setShowPin] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [isSetup, setIsSetup] = useState(false)

  if (isAuthenticated) {
    navigate("/", { replace: true })
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (pin.length < 4) {
      setError("PIN must be at least 4 digits")
      return
    }
    setError("")
    setLoading(true)
    try {
      if (isSetup) {
        await setup(pin)
      } else {
        await login(pin)
      }
      navigate("/", { replace: true })
    } catch (err) {
      const msg = err.response?.data?.message || "Login failed"
      if (msg.includes("No PIN set")) {
        setIsSetup(true)
        setError("")
      } else {
        setError(msg)
      }
    }
    setLoading(false)
  }

  return (
    <div style={{
      minHeight: "100dvh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "2rem",
      background: "linear-gradient(135deg, #14532d 0%, #166534 50%, #22c55e 100%)",
    }}>
      <div style={{
        background: "white",
        borderRadius: "1.5rem",
        padding: "2.5rem 2rem",
        width: "100%",
        maxWidth: "22rem",
        textAlign: "center",
        boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
      }}>
        <div style={{
          width: "4rem", height: "4rem",
          borderRadius: "1rem",
          background: "var(--color-primary-50)",
          display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 1.5rem",
        }}>
          <Lock size={28} color="var(--color-primary)" />
        </div>

        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.25rem", color: "var(--color-primary-dark)" }}>
          धनदाई रेंटल
        </h1>
        <p style={{ fontSize: "0.875rem", color: "var(--color-text-secondary)", marginBottom: "2rem" }}>
          {isSetup ? t("auth.setupPin") : t("auth.enterPin")}
        </p>

        <form onSubmit={handleSubmit}>
          <div style={{ position: "relative", marginBottom: "1rem" }}>
            <input
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder="● ● ● ●"
              className="input"
              style={{
                textAlign: "center",
                fontSize: "1.5rem",
                letterSpacing: "0.75rem",
                paddingRight: "3rem",
              }}
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPin(!showPin)}
              style={{
                position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)",
                background: "none", border: "none", cursor: "pointer",
                color: "var(--color-text-muted)",
              }}
            >
              {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {error && (
            <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "1rem", fontWeight: 600 }}>
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: "100%" }} disabled={loading || pin.length < 4}>
            {loading ? <div className="spinner" style={{ width: "1.25rem", height: "1.25rem", borderWidth: "2px" }} /> : (isSetup ? t("auth.setupPin") : t("auth.login"))}
          </button>
        </form>
      </div>
    </div>
  )
}
