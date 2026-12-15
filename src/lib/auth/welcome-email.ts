import env from '@/config/env';
import { getRuntimeVar } from '@/lib/env';
import { classroomDb } from '@/lib/classroom/db';

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export interface WelcomeEmailDispatchResult {
  sent: boolean;
  provider?: 'resend' | 'smtp' | 'dev_fallback';
  error?: string;
}

export async function dispatchWelcomeGreetingEmail(params: {
  email: string;
  name: string;
}): Promise<WelcomeEmailDispatchResult> {
  const email = params.email.trim().toLowerCase();
  const safeName = escapeHtml(params.name.trim() || 'Developer');
  const fromAddress =
    getRuntimeVar('EMAIL_FROM') || 'Cortex Code Platform <support@cortexcode.io>';
  const subject = 'Welcome to Cortex Code Platform - Congratulations on Joining!';
  const textBody = `Congratulations ${params.name.trim() || 'Developer'}!\n\nWelcome to Cortex Code Platform. Your account is active and ready to use.\n\nExplore:\n- Cloud IDE: Write, compile, and run code across 16+ languages.\n- Practice Hub: Solve 290+ DSA, Programming, and SQL challenges.\n- Benchmark Split Workspace: Collaborate and compare solutions side-by-side.\n- Local AI Assistant: Get instant hints and code explanations.\n\nHappy coding!`;
  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #141417; color: #f4f4f5; border: 1px solid #27272a; border-radius: 12px;">
      <h2 style="margin: 0 0 12px 0; font-size: 20px; color: #ffffff;">Congratulations &amp; Welcome to Cortex!</h2>
      <p style="margin: 0 0 14px 0; font-size: 14px; color: #a1a1aa; line-height: 1.6;">
        Hello <strong style="color: #ffffff;">${safeName}</strong>, thank you for signing in to <strong style="color: #f59e0b;">Cortex Code Platform</strong>. Your developer workspace is ready.
      </p>
      <div style="margin: 18px 0; padding: 16px; background: #1f1f23; border: 1px solid #3f3f46; border-radius: 8px;">
        <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 600; color: #f59e0b;">What you can do right away:</p>
        <ul style="margin: 0; padding-left: 18px; font-size: 13px; color: #d4d4d8; line-height: 1.7;">
          <li><strong>Cloud IDE:</strong> Create projects, edit files, and execute 16+ languages.</li>
          <li><strong>Practice Hub:</strong> Solve curated DSA, Programming, and SQL problems.</li>
          <li><strong>Benchmark Split Workspace:</strong> Collaborate live and compare runtime complexity.</li>
          <li><strong>Local AI Assistant:</strong> Chat about your code privately in-browser.</li>
        </ul>
      </div>
      <p style="margin: 0; font-size: 12px; color: #71717a;">
        Happy coding from the Cortex Code Platform team.
      </p>
    </div>
  `;

  try {
    const resendKey = getRuntimeVar('RESEND_API_KEY') || env.RESEND_API_KEY;
    if (resendKey) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: fromAddress,
          to: email,
          subject,
          html: htmlBody,
          text: textBody,
        }),
      });

      if (response.ok) {
        return { sent: true, provider: 'resend' };
      }
      const errText = await response.text().catch(() => '');
      console.error('[welcome-email] Resend dispatch rejected:', errText);
    }

    const smtpHost = getRuntimeVar('SMTP_HOST');
    const smtpPortRaw = getRuntimeVar('SMTP_PORT');
    const smtpPort = smtpPortRaw ? parseInt(smtpPortRaw, 10) : 587;
    const smtpUser = getRuntimeVar('SMTP_USER');
    const smtpPass = getRuntimeVar('SMTP_PASS');

    if (smtpHost && smtpUser && smtpPass) {
      const nodemailerMod = await import('nodemailer');
      const nodemailer = nodemailerMod.default || nodemailerMod;
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: smtpUser,
        to: email,
        subject,
        text: textBody,
        html: htmlBody,
      });

      return { sent: true, provider: 'smtp' };
    }

    if (process.env.NODE_ENV !== 'production') {
      console.info('[welcome-email] Development welcome greeting for', email);
      return { sent: true, provider: 'dev_fallback' };
    }

    return { sent: false, error: 'Email service not configured' };
  } catch (error: any) {
    console.error('[welcome-email] Error sending greeting:', error?.message || error);
    return { sent: false, error: error?.message || 'Unknown email error' };
  }
}

/**
 * Sends a congratulations & greetings email on the user's first login only.
 * Persists `preferences.welcomeEmailSent = true` in user_private_data so repeat logins never re-send.
 */
export async function sendFirstLoginGreetingIfNeeded(user: {
  id: string;
  email: string;
  name: string;
}): Promise<boolean> {
  if (!user?.id || !user?.email) return false;
  try {
    const existingPrivate = await classroomDb.getUserPrivateData(user.id);
    if (existingPrivate?.preferences?.welcomeEmailSent) {
      return false;
    }

    await classroomDb.upsertUserPrivateData(user.id, {
      preferences: {
        ...(existingPrivate?.preferences || {}),
        theme: existingPrivate?.preferences?.theme || 'cortex-dark',
        welcomeEmailSent: true,
      },
    });

    const res = await dispatchWelcomeGreetingEmail({
      email: user.email,
      name: user.name,
    });
    return res.sent;
  } catch (error: any) {
    console.error('[welcome-email] First-login greeting failed:', error?.message || error);
    return false;
  }
}
