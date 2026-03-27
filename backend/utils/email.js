'use strict';

const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host:   process.env.SMTP_HOST,
      port:   Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      tls: { rejectUnauthorized: process.env.NODE_ENV === 'production' },
    });
  }
  return transporter;
}

/**
 * Send a Teaching Assistant invite email.
 * @param {object} opts
 * @param {string} opts.toEmail    - TA's @st.ug.edu.gh address
 * @param {string} opts.lecName    - Lecturer's full name
 * @param {string} opts.code       - Unique invite code
 * @param {string} opts.signupUrl  - Link to the TA signup page
 */
async function sendTAInvite({ toEmail, lecName, code, signupUrl }) {
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <style>
    body { font-family: Arial, sans-serif; background:#f5f4f0; margin:0; padding:20px; }
    .card { background:#fff; max-width:560px; margin:0 auto; border-radius:12px; padding:36px 40px; border:1px solid #e5e3da; }
    .logo { text-align:center; margin-bottom:24px; }
    .logo img { height:60px; }
    h2 { color:#1a1a18; font-size:22px; margin-bottom:8px; }
    p  { color:#444; font-size:15px; line-height:1.7; margin-bottom:14px; }
    .code-box { background:#1a1a18; color:#5dcaa5; font-family:monospace; font-size:28px; font-weight:700; letter-spacing:.15em; text-align:center; padding:20px; border-radius:10px; margin:24px 0; }
    .cta { display:block; background:#534ab7; color:#fff; text-decoration:none; text-align:center; padding:14px 28px; border-radius:8px; font-size:16px; font-weight:600; margin:24px 0; }
    .footer { font-size:12px; color:#aaa; text-align:center; margin-top:24px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">
      <img src="https://www.ug.edu.gh/sites/default/files/UG_Logo.png" alt="University of Ghana"/>
    </div>
    <h2>You've been invited as a Teaching Assistant</h2>
    <p>Hello,</p>
    <p><strong>${lecName}</strong> has added you as a Teaching Assistant on the
       <strong>UG QR Attendance System</strong>. You will have full access to their
       attendance dashboard.</p>
    <p><strong>Your one-time invite code:</strong></p>
    <div class="code-box">${code}</div>
    <p>Click the button below to create your Teaching Assistant account.
       This code expires in <strong>48 hours</strong>.</p>
    <a class="cta" href="${signupUrl}">Create my Teaching Assistant account →</a>
    <p style="font-size:13px;color:#888;">
      If you were not expecting this invitation, you can ignore this email.
    </p>
    <div class="footer">
      University of Ghana QR Attendance System<br/>
      Legon, Accra, Ghana
    </div>
  </div>
</body>
</html>`;

  await getTransporter().sendMail({
    from:    process.env.EMAIL_FROM,
    to:      toEmail,
    subject: `Teaching Assistant Invitation – UG QR Attendance (Code: ${code})`,
    html,
    text: `You've been invited as a Teaching Assistant by ${lecName}.\n\nYour invite code: ${code}\n\nSign up at: ${signupUrl}\n\nThis code expires in 48 hours.`,
  });
}

module.exports = { sendTAInvite };
