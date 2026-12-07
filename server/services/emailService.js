import nodemailer from "nodemailer"

// Lazy-initialized transporter (env vars aren't available at import time)
let transporter = null

/**
 * Check whether Brevo HTTP API key is configured (used on cloud hosts like Render Free Tier)
 */
export function isBrevoApiConfigured() {
  const apiKey = process.env.BREVO_API_KEY
  return Boolean(apiKey && !apiKey.includes("your_brevo_api_key"))
}

/**
 * Check whether SMTP credentials are configured (and not placeholder defaults)
 */
export function isSmtpConfigured() {
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  return Boolean(
    user &&
    pass &&
    !user.includes("your_smtp_user") &&
    !pass.includes("your_smtp_password")
  )
}

/**
 * True if at least one email transport (Brevo HTTPS API or SMTP) is configured
 */
export function isEmailConfigured() {
  return isBrevoApiConfigured() || isSmtpConfigured()
}

async function sendViaBrevoApi({ fromName, fromEmail, toEmail, subject, html }) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: fromName, email: fromEmail },
      to: [{ email: toEmail }],
      subject,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(15000),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => "")
    throw new Error(`Brevo API error (${res.status}): ${errText || res.statusText}`)
  }
}

function getTransporter() {
  if (!isSmtpConfigured()) {
    throw new Error("SMTP credentials are not configured")
  }

  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp-relay.brevo.com",
      port,
      secure: port === 465, // SSL on 465, STARTTLS on 587
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  }
  return transporter
}

/**
 * Send a 6-digit OTP to the owner's email
 * @param {string} toEmail - recipient email
 * @param {string} otp - 6-digit OTP string
 */
export async function sendOTP(toEmail, otp) {
  const fromName = process.env.SMTP_FROM_NAME || "धनदाई रेंटल"
  const smtpUser = process.env.SMTP_USER
  const fallbackSender =
    smtpUser && !smtpUser.endsWith("@smtp-brevo.com")
      ? smtpUser
      : process.env.OWNER_EMAIL
  const fromEmail = process.env.SMTP_FROM_EMAIL || fallbackSender
  const subject = "🔐 PIN Reset OTP — धनदाई रेंटल"
  const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px; background: #f8faf8; border-radius: 16px;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; width: 56px; height: 56px; border-radius: 14px; background: linear-gradient(135deg, #14532d, #22c55e); line-height: 56px; font-size: 28px; color: white;">
            🔒
          </div>
        </div>
        <h2 style="text-align: center; color: #14532d; margin: 0 0 8px;">PIN Reset Request</h2>
        <p style="text-align: center; color: #6b7280; font-size: 14px; margin: 0 0 28px;">
          Use this OTP to reset your PIN for <strong>धनदाई रेंटल</strong>
        </p>
        <div style="background: white; border: 2px dashed #22c55e; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
          <span style="font-size: 36px; font-weight: 700; letter-spacing: 12px; color: #14532d;">
            ${otp}
          </span>
        </div>
        <p style="text-align: center; color: #9ca3af; font-size: 13px; margin: 0;">
          This OTP expires in <strong>5 minutes</strong>.<br/>
          If you didn't request this, please ignore this email.
        </p>
      </div>
    `

  // Prefer Brevo HTTPS API (port 443) when configured — Render Free Tier blocks SMTP ports 25/465/587
  if (isBrevoApiConfigured()) {
    await sendViaBrevoApi({ fromName, fromEmail, toEmail, subject, html })
    return
  }

  const info = await getTransporter().sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: toEmail,
    subject,
    html,
  })
  if (!info?.accepted?.length || info?.rejected?.length) {
    throw new Error("SMTP server rejected the recipient email")
  }
}
