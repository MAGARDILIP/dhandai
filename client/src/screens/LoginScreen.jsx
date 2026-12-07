// Force Vite HMR
import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { useLanguage } from "../context/LanguageContext"
import { pingHealth, forgotPin as forgotPinApi, verifyOtp as verifyOtpApi, resetPin as resetPinApi } from "../api/authApi"
import { Lock, Eye, EyeOff, ArrowLeft, Mail, KeyRound, ShieldCheck, CheckCircle2 } from "lucide-react"

function getApiErrorMessage(err, fallback) {
  const apiMessage = err?.response?.data?.message
  if (apiMessage) return apiMessage
  if (err?.code === "ECONNABORTED") {
    return "Server took too long to wake up (timeout). Please try again."
  }
  if (!err?.response) {
    return "Cannot reach server. Check your internet or backend status."
  }
  if (err.response.status >= 502) {
    return "Server is starting up. Please wait a few seconds and retry."
  }
  return fallback
}

export default function LoginScreen() {
  const { login, setup, isAuthenticated } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()

  // Mode: "login" | "forgot" | "otp" | "newpin" | "success"
  const [mode, setMode] = useState("login")

  // Login state
  const [pin, setPin] = useState("")
  const [showPin, setShowPin] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [isSetup, setIsSetup] = useState(false)

  // Forgot/Reset state
  const [maskedEmail, setMaskedEmail] = useState("")
  const [otp, setOtp] = useState("")
  const [newPin, setNewPin] = useState("")
  const [showNewPin, setShowNewPin] = useState(false)
  const [otpTimer, setOtpTimer] = useState(0)

  // Timer effect for OTP resend
  useEffect(() => {
    if (otpTimer <= 0) return
    const timer = setTimeout(() => {
      setOtpTimer((prev) => prev - 1)
    }, 1000)
    return () => clearTimeout(timer)
  }, [otpTimer])

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true })
    } else {
      // Pre-warm backend (e.g. Render cold start) while user enters PIN
      pingHealth().catch(() => {})
    }
  }, [isAuthenticated, navigate])

  if (isAuthenticated) {
    return null
  }

  // ── Login handler ──────────────────────────────────────────
  const handleLogin = async (e) => {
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
      const msg = getApiErrorMessage(err, "Login failed")
      if (msg.includes("No PIN set")) {
        setIsSetup(true)
        setError("")
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  // ── Send OTP handler ──────────────────────────────────────
  const handleForgotPin = async () => {
    setError("")
    setLoading(true)
    try {
      const res = await forgotPinApi()
      setMaskedEmail(res.data.data.maskedEmail)
      setOtp("")
      setMode("otp")
      setOtpTimer(60)
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to send OTP"))
    } finally {
      setLoading(false)
    }
  }

  // ── Verify OTP handler ────────────────────────────────────
  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    if (otp.length !== 6) {
      setError("OTP must be 6 digits")
      return
    }
    setError("")
    setLoading(true)
    try {
      await verifyOtpApi(otp)
      // OTP is valid — now show new PIN screen
      setMode("newpin")
      setError("")
    } catch (err) {
      setError(getApiErrorMessage(err, "Incorrect OTP"))
    } finally {
      setLoading(false)
    }
  }

  // ── Reset PIN handler ─────────────────────────────────────
  const handleResetPin = async (e) => {
    e.preventDefault()
    if (newPin.length < 4) {
      setError("PIN must be at least 4 digits")
      return
    }
    setError("")
    setLoading(true)
    try {
      const res = await resetPinApi(otp, newPin)
      const token = res.data.data.token
      localStorage.setItem("dhanadai_token", token)
      setMode("success")
      setTimeout(() => {
        window.location.reload()
      }, 1500)
    } catch (err) {
      setError(getApiErrorMessage(err, "Reset failed"))
    } finally {
      setLoading(false)
    }
  }

  // ── Back to login ─────────────────────────────────────────
  const goBackToLogin = () => {
    setMode("login")
    setError("")
    setOtp("")
    setNewPin("")
    setMaskedEmail("")
  }

  // ── Shared styles ─────────────────────────────────────────
  const cardStyle = {
    background: "white",
    borderRadius: "1.5rem",
    padding: "2.5rem 2rem",
    width: "100%",
    maxWidth: "22rem",
    textAlign: "center",
    boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
    animation: "fadeSlideIn 0.35s ease-out",
  }

  const pinInputStyle = {
    textAlign: "center",
    fontSize: "1.5rem",
    letterSpacing: "0.75rem",
    paddingRight: "3rem",
  }

  const otpInputStyle = {
    textAlign: "center",
    fontSize: "1.75rem",
    letterSpacing: "1rem",
    fontWeight: 700,
    color: "var(--color-primary-dark)",
  }

  const subtitleStyle = {
    fontSize: "0.875rem",
    color: "var(--color-text-secondary)",
    marginBottom: "2rem",
  }

  const iconBgStyle = (bg = "var(--color-primary-50)") => ({
    width: "4rem",
    height: "4rem",
    borderRadius: "1rem",
    background: bg,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 1.5rem",
  })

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

      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulseCheck {
          0% { transform: scale(0.5); opacity: 0; }
          60% { transform: scale(1.15); }
          100% { transform: scale(1); opacity: 1; }
        }
        .forgot-link {
          background: none;
          border: none;
          color: var(--color-primary);
          font-size: 0.8125rem;
          font-weight: 600;
          cursor: pointer;
          padding: 0.5rem;
          transition: opacity 0.2s;
        }
        .forgot-link:hover { opacity: 0.7; }
        .back-btn {
          position: absolute;
          top: 1.25rem;
          left: 1.25rem;
          background: none;
          border: none;
          cursor: pointer;
          color: var(--color-text-muted);
          padding: 0.25rem;
          border-radius: 0.5rem;
          transition: background 0.2s;
        }
        .back-btn:hover { background: var(--color-primary-50); }
        .masked-email {
          display: inline-block;
          background: var(--color-primary-50);
          color: var(--color-primary-dark);
          padding: 0.375rem 1rem;
          border-radius: 2rem;
          font-size: 0.8125rem;
          font-weight: 600;
          margin-bottom: 1.5rem;
        }
        .otp-verified-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.375rem;
          background: #dcfce7;
          color: #16a34a;
          padding: 0.375rem 1rem;
          border-radius: 2rem;
          font-size: 0.8125rem;
          font-weight: 600;
          margin-bottom: 1.5rem;
        }
      `}</style>

      {/* ────────────── LOGIN MODE ────────────── */}
      {mode === "login" && (
        <div style={cardStyle}>
          <div style={iconBgStyle()}>
            <Lock size={28} color="var(--color-primary)" />
          </div>

          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.25rem", color: "var(--color-primary-dark)" }}>
            धनदाई रेंटल
          </h1>
          <p style={subtitleStyle}>
            {isSetup ? t("auth.setupPin") : t("auth.enterPin")}
          </p>

          <form onSubmit={handleLogin}>
            <div style={{ position: "relative", marginBottom: "1rem" }}>
              <input
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ""))
                  if (error) setError("")
                }}
                placeholder="● ● ● ●"
                className="input"
                style={pinInputStyle}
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

          {!isSetup && (
            <button
              className="forgot-link"
              onClick={() => { setMode("forgot"); setError(""); }}
              style={{ marginTop: "1rem" }}
            >
              {t("auth.forgotPin")}
            </button>
          )}
        </div>
      )}

      {/* ────────────── FORGOT MODE (send OTP) ────────────── */}
      {mode === "forgot" && (
        <div style={{ ...cardStyle, position: "relative" }}>
          <button className="back-btn" onClick={goBackToLogin}>
            <ArrowLeft size={20} />
          </button>

          <div style={iconBgStyle("#fef3c7")}>
            <Mail size={28} color="#d97706" />
          </div>

          <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.5rem", color: "var(--color-primary-dark)" }}>
            {t("auth.forgotPin")}
          </h2>
          <p style={{ ...subtitleStyle, marginBottom: "1.5rem" }}>
            {t("auth.sendOtp")}
          </p>

          {error && (
            <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "1rem", fontWeight: 600 }}>
              {error}
            </p>
          )}

          <button
            className="btn btn-primary"
            style={{ width: "100%" }}
            onClick={handleForgotPin}
            disabled={loading || otpTimer > 0}
          >
            {loading
              ? <div className="spinner" style={{ width: "1.25rem", height: "1.25rem", borderWidth: "2px" }} />
              : <>
                  <Mail size={16} style={{ marginRight: "0.5rem", verticalAlign: "middle" }} />
                  {otpTimer > 0 ? `${t("auth.sendOtp")} (${otpTimer}s)` : t("auth.sendOtp")}
                </>
            }
          </button>
        </div>
      )}

      {/* ────────────── OTP MODE (enter & verify OTP only) ────────────── */}
      {mode === "otp" && (
        <div style={{ ...cardStyle, position: "relative" }} key="otp-card">
          <button className="back-btn" onClick={goBackToLogin}>
            <ArrowLeft size={20} />
          </button>

          <div style={iconBgStyle("#dbeafe")}>
            <KeyRound size={28} color="#2563eb" />
          </div>

          <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.5rem", color: "var(--color-primary-dark)" }}>
            {t("auth.enterOtp")}
          </h2>

          <p style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)", marginBottom: "0.5rem" }}>
            {t("auth.otpSentTo")}
          </p>
          <span className="masked-email">{maskedEmail}</span>

          <form onSubmit={handleVerifyOtp}>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, ""))
                if (error) setError("")
              }}
              placeholder="● ● ● ● ● ●"
              className="input"
              style={{
                ...otpInputStyle,
                marginBottom: "1rem",
                borderColor: error ? "var(--color-danger)" : undefined,
              }}
              autoFocus
            />

            {error && (
              <p
                role="alert"
                style={{
                  color: "var(--color-danger)",
                  background: "var(--color-danger-light)",
                  border: "1px solid #fecaca",
                  borderRadius: "0.5rem",
                  padding: "0.5rem 0.75rem",
                  fontSize: "0.8125rem",
                  marginBottom: "1rem",
                  fontWeight: 600,
                }}
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%" }}
              disabled={loading}
            >
              {loading
                ? <div className="spinner" style={{ width: "1.25rem", height: "1.25rem", borderWidth: "2px" }} />
                : <>
                    <ShieldCheck size={16} style={{ marginRight: "0.5rem", verticalAlign: "middle" }} />
                    Verify OTP
                  </>
              }
            </button>
          </form>

          {/* Resend OTP */}
          <button
            className="forgot-link"
            onClick={handleForgotPin}
            disabled={loading || otpTimer > 0}
            style={{ marginTop: "1rem", color: otpTimer > 0 ? "var(--color-text-muted)" : "var(--color-primary)" }}
          >
            {otpTimer > 0 ? `${t("auth.sendOtp")} ↻ (${otpTimer}s)` : `${t("auth.sendOtp")} ↻`}
          </button>
        </div>
      )}

      {/* ────────────── NEW PIN MODE (OTP verified, set new PIN) ────────────── */}
      {mode === "newpin" && (
        <div style={{ ...cardStyle, position: "relative" }} key="newpin-card">
          <button className="back-btn" onClick={goBackToLogin}>
            <ArrowLeft size={20} />
          </button>

          <div style={iconBgStyle("#dcfce7")}>
            <Lock size={28} color="#16a34a" />
          </div>

          <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.5rem", color: "var(--color-primary-dark)" }}>
            {t("auth.newPin")}
          </h2>

          <span className="otp-verified-badge">
            <ShieldCheck size={14} />
            OTP Verified ✓
          </span>

          <form onSubmit={handleResetPin}>
            <div style={{ position: "relative", marginBottom: "1rem" }}>
              <input
                type={showNewPin ? "text" : "password"}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={newPin}
                onChange={(e) => {
                  setNewPin(e.target.value.replace(/\D/g, ""))
                  if (error) setError("")
                }}
                placeholder="● ● ● ●"
                className="input"
                style={pinInputStyle}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowNewPin(!showNewPin)}
                style={{
                  position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)",
                  background: "none", border: "none", cursor: "pointer",
                  color: "var(--color-text-muted)",
                }}
              >
                {showNewPin ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {error && (
              <p style={{ color: "var(--color-danger)", fontSize: "0.8125rem", marginBottom: "1rem", fontWeight: 600 }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%" }}
              disabled={loading || newPin.length < 4}
            >
              {loading
                ? <div className="spinner" style={{ width: "1.25rem", height: "1.25rem", borderWidth: "2px" }} />
                : t("auth.resetPin")
              }
            </button>
          </form>
        </div>
      )}

      {/* ────────────── SUCCESS MODE ────────────── */}
      {mode === "success" && (
        <div style={cardStyle}>
          <div style={{
            ...iconBgStyle("#dcfce7"),
            animation: "pulseCheck 0.5s ease-out",
          }}>
            <CheckCircle2 size={32} color="#16a34a" />
          </div>

          <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--color-primary-dark)", marginBottom: "0.5rem" }}>
            {t("auth.pinResetSuccess")}
          </h2>
          <p style={subtitleStyle}>
            Redirecting...
          </p>
        </div>
      )}
    </div>
  )
}
