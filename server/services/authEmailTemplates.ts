import { escapeHtml } from '../validation';

export type AuthEmailTemplateId =
  | 'welcome'
  | 'email_verification'
  | 'password_reset'
  | 'password_changed'
  | 'new_login'
  | 'email_changed'
  | 'account_deactivated'
  | 'deletion_requested'
  | 'deletion_completed'
  | 'authority_decision'
  | 'officer_invitation';

export interface RenderedAuthEmail {
  subject: string;
  html: string;
  text: string;
}

function wrapCivicEmailLayout(params: {
  title: string;
  badge: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<p style="margin:24px 0;"><a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background:#312E81;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:10px;">${escapeHtml(params.ctaLabel)}</a></p>`
      : '';

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#F8FAFC;font-family:Inter,system-ui,-apple-system,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:20px 28px;background:linear-gradient(135deg,#312E81,#4338CA);color:#FFFFFF;">
        <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.85;">CivicTrack India · Report. Track. Resolve.</div>
        <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;">${escapeHtml(params.title)}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;font-size:14px;line-height:1.6;color:#334155;">
        <span style="display:inline-block;margin-bottom:14px;padding:4px 10px;border-radius:999px;background:#EEF2FF;color:#312E81;font-size:11px;font-weight:600;">${escapeHtml(params.badge)}</span>
        ${params.bodyHtml}
        ${ctaBlock}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#F1F5F9;font-size:12px;color:#64748B;border-top:1px solid #E2E8F0;">
        ${escapeHtml(params.footerNote || 'This is an automated security/account notice from CivicTrack India. Never share your password or verification links with anyone.')}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderAuthEmailTemplate(
  template: AuthEmailTemplateId,
  data: {
    recipientName?: string;
    actionUrl?: string;
    detail?: string;
    decision?: 'approved' | 'rejected';
    organizationName?: string;
  }
): RenderedAuthEmail {
  const name = escapeHtml(data.recipientName || 'Citizen');
  const detail = escapeHtml(data.detail || '');

  switch (template) {
    case 'welcome':
      return {
        subject: 'Welcome to CivicTrack India — Report. Track. Resolve.',
        text: `Welcome ${data.recipientName || 'Citizen'}, your CivicTrack India account is ready. Verify your email to report and track civic issues.`,
        html: wrapCivicEmailLayout({
          title: 'Welcome to CivicTrack India',
          badge: 'Account Created',
          bodyHtml: `<p>Hello ${name},</p><p>Your CivicTrack India account has been created. Once your email is verified, you can submit geo-tagged civic reports, track municipal SLAs, and verify completed repairs.</p>`,
          ctaLabel: data.actionUrl ? 'Open CivicTrack' : undefined,
          ctaUrl: data.actionUrl,
        }),
      };
    case 'email_verification':
      return {
        subject: 'Verify your CivicTrack India email address',
        text: `Hello ${data.recipientName || 'Citizen'}, verify your email address using the link: ${data.actionUrl || ''}`,
        html: wrapCivicEmailLayout({
          title: 'Verify Your Email Address',
          badge: 'Email Verification',
          bodyHtml: `<p>Hello ${name},</p><p>Please confirm your email address to activate full complaint reporting and verification features on CivicTrack India.</p>`,
          ctaLabel: data.actionUrl ? 'Verify Email' : undefined,
          ctaUrl: data.actionUrl,
        }),
      };
    case 'password_reset':
      return {
        subject: 'CivicTrack India — Password Reset Request',
        text: `We received a password reset request for your CivicTrack India account. If you did not request this, you can safely ignore this email.`,
        html: wrapCivicEmailLayout({
          title: 'Password Reset Request',
          badge: 'Security Notice',
          bodyHtml: `<p>Hello ${name},</p><p>A password reset was requested for your CivicTrack India account. This link expires shortly and can only be used once.</p>`,
          ctaLabel: data.actionUrl ? 'Reset Password' : undefined,
          ctaUrl: data.actionUrl,
        }),
      };
    case 'password_changed':
      return {
        subject: 'CivicTrack India — Your Password Was Changed',
        text: `Your CivicTrack India password was updated. If you did not make this change, reset your password immediately.`,
        html: wrapCivicEmailLayout({
          title: 'Password Updated',
          badge: 'Security Alert',
          bodyHtml: `<p>Hello ${name},</p><p>Your CivicTrack India password was recently changed. If you did not authorize this update, recover your account immediately and revoke active sessions.</p>`,
        }),
      };
    case 'new_login':
      return {
        subject: 'CivicTrack India — New Sign-In Detected',
        text: `A new sign-in to your CivicTrack India account occurred. ${data.detail || ''}`,
        html: wrapCivicEmailLayout({
          title: 'New Sign-In Activity',
          badge: 'Login Alert',
          bodyHtml: `<p>Hello ${name},</p><p>A new sign-in was recorded on your CivicTrack India account. ${detail}</p>`,
        }),
      };
    case 'email_changed':
      return {
        subject: 'CivicTrack India — Email Address Change Initiated',
        text: `An email address update was requested for your CivicTrack India account.`,
        html: wrapCivicEmailLayout({
          title: 'Email Address Updated',
          badge: 'Account Security',
          bodyHtml: `<p>Hello ${name},</p><p>An email address change was initiated on your account. Verification of the new address is required before sign-in credentials change.</p>`,
        }),
      };
    case 'account_deactivated':
      return {
        subject: 'CivicTrack India — Account Deactivated',
        text: `Your CivicTrack India account has been deactivated. Submitted civic records remain preserved per municipal retention policy.`,
        html: wrapCivicEmailLayout({
          title: 'Account Deactivated',
          badge: 'Account Status',
          bodyHtml: `<p>Hello ${name},</p><p>Your CivicTrack India workspace access has been deactivated. Previously submitted civic complaints and audit records remain preserved per retention policy.</p>`,
        }),
      };
    case 'deletion_requested':
      return {
        subject: 'CivicTrack India — Account Deletion Request Recorded',
        text: `Your account deletion request has been recorded. Personal access is suspended while municipal audit records are retained per policy.`,
        html: wrapCivicEmailLayout({
          title: 'Account Deletion Request Recorded',
          badge: 'Data & Privacy',
          bodyHtml: `<p>Hello ${name},</p><p>We have recorded your verified account deletion request. Active sessions are revoked and personal contact details are queued for removal/anonymization while preserving required municipal audit records.</p>`,
        }),
      };
    case 'deletion_completed':
      return {
        subject: 'CivicTrack India — Account Deletion Completed',
        text: `Your personal CivicTrack India account has been closed and eligible personal identifiers have been anonymized.`,
        html: wrapCivicEmailLayout({
          title: 'Account Deletion Finalized',
          badge: 'Data & Privacy',
          bodyHtml: `<p>Hello ${name},</p><p>Your CivicTrack India personal account has been closed and eligible personal identifiers have been removed or anonymized.</p>`,
        }),
      };
    case 'authority_decision':
      return {
        subject: `CivicTrack India — Authority Onboarding ${data.decision === 'approved' ? 'Approved' : 'Update'}`,
        text: `Your authority onboarding request for ${data.organizationName || 'your organization'} has been ${data.decision || 'reviewed'}. ${data.detail || ''}`,
        html: wrapCivicEmailLayout({
          title: `Authority Onboarding ${data.decision === 'approved' ? 'Approved' : 'Reviewed'}`,
          badge: 'Organization Verification',
          bodyHtml: `<p>Hello ${name},</p><p>Your authority onboarding request for <strong>${escapeHtml(data.organizationName || 'your organization')}</strong> has been marked <strong>${escapeHtml(data.decision || 'reviewed')}</strong>. ${detail}</p>`,
        }),
      };
    case 'officer_invitation':
      return {
        subject: `CivicTrack India — Official Invitation from ${data.organizationName || 'Municipal Authority'}`,
        text: `You have been invited to join ${data.organizationName || 'a verified authority'} on CivicTrack India. ${data.actionUrl || ''}`,
        html: wrapCivicEmailLayout({
          title: 'Municipal Officer Invitation',
          badge: 'Role Invitation',
          bodyHtml: `<p>Hello ${name},</p><p>You have been invited to join <strong>${escapeHtml(data.organizationName || 'a verified organization')}</strong> on CivicTrack India. Sign in with this invited email address to accept your role assignment.</p>`,
          ctaLabel: data.actionUrl ? 'Review Invitation' : undefined,
          ctaUrl: data.actionUrl,
        }),
      };
  }
}

export async function sendAuthLifecycleEmail(params: {
  to: string;
  template: AuthEmailTemplateId;
  data: Parameters<typeof renderAuthEmailTemplate>[1];
}): Promise<{ delivered: boolean; provider: 'resend' | 'sendgrid' | 'none' }> {
  const rendered = renderAuthEmailTemplate(params.template, params.data);
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const sendgridKey = process.env.SENDGRID_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || 'CivicTrack India <noreply@civictrack.in>';

  if (resendKey && resendKey !== 'replace_me') {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      }),
    });
    return { delivered: res.ok, provider: 'resend' };
  }

  if (sendgridKey && sendgridKey !== 'replace_me') {
    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sendgridKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: params.to }] }],
        from: { email: from },
        subject: rendered.subject,
        content: [
          { type: 'text/plain', value: rendered.text },
          { type: 'text/html', value: rendered.html },
        ],
      }),
    });
    return { delivered: res.ok, provider: 'sendgrid' };
  }

  return { delivered: false, provider: 'none' };
}
