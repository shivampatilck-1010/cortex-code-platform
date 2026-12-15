-- Email OTP verification records for custom email signup
CREATE TABLE IF NOT EXISTS email_verification_otps (
  email TEXT PRIMARY KEY,
  otp_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
