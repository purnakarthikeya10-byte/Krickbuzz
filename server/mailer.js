const nodemailer = require('nodemailer');

function smtpConfig() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
    throw new Error('Email delivery is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM.');
  }
  return {
    host: SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
    from: SMTP_FROM
  };
}

async function sendOtp(email, code, purpose) {
  const config = smtpConfig();
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth
  });
  await transporter.sendMail({
    from: config.from,
    to: email,
    subject: purpose === 'signup' ? 'Verify your Krikbuzz account' : 'Your Krikbuzz sign-in code',
    text: `Your Krikbuzz verification code is ${code}. It expires in 10 minutes. If you did not request this code, you can ignore this email.`
  });
}

module.exports = { sendOtp };
