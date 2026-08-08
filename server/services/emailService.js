import nodemailer from "nodemailer"

// Lazy-initialized transporter (env vars aren't available at import time)
let transporter = null

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp-relay.brevo.com",
      port: Number(process.env.SMTP_PORT) || 587,
      secure: false, // STARTTLS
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
  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER

  const mailOptions = {
    from: `"${fromName}" <${fromEmail}>`,
    to: toEmail,
    subject: "🔐 PIN Reset OTP — धनदाई रेंटल",
    html: `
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
    `,
  }

  await getTransporter().sendMail(mailOptions)
}
