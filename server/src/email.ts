import nodemailer, { type Transporter } from 'nodemailer';
import type { SmtpConfig } from './config.js';

export interface SentEmailRecord {
  to: string;
  subject: string;
  text: string;
  html: string;
  kind: 'verify_email' | 'password_reset';
  token: string;
  sentAtIso: string;
  transport: 'smtp' | 'dev_outbox';
}

export class EmailService {
  private readonly transporter: Transporter | null;
  private readonly smtpConfig: SmtpConfig | null;
  private readonly outbox: SentEmailRecord[] = [];

  constructor(smtpConfig: SmtpConfig | null) {
    this.smtpConfig = smtpConfig;
    this.transporter = smtpConfig
      ? nodemailer.createTransport({
          host: smtpConfig.host,
          port: smtpConfig.port,
          secure: smtpConfig.secure,
          auth: smtpConfig.user
            ? { user: smtpConfig.user, pass: smtpConfig.pass }
            : undefined,
        })
      : null;
  }

  isSmtpConfigured(): boolean {
    return this.transporter !== null;
  }

  getDevOutbox(): readonly SentEmailRecord[] {
    return this.outbox;
  }

  clearDevOutbox(): void {
    this.outbox.length = 0;
  }

  async sendVerificationEmail(params: {
    to: string;
    displayName: string;
    token: string;
    publicBaseUrl: string;
  }): Promise<SentEmailRecord> {
    const verifyUrl = `${params.publicBaseUrl}/play/?verifyEmailToken=${encodeURIComponent(params.token)}`;
    const subject = 'Verify your Kombi Empire Harare account';
    const text = [
      `Mhoro ${params.displayName},`,
      '',
      'Welcome to Kombi Empire! Verify your email address to protect your Harare fleet and cloud saves:',
      verifyUrl,
      '',
      `Or paste this verification code inside the Account menu: ${params.token}`,
      '',
      'This link expires in 24 hours. If you did not create this account, you can ignore this email.',
    ].join('\n');

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;background:#1a1e24;color:#f5f0e6;padding:24px;border-radius:10px;max-width:560px;margin:0 auto;">
        <div style="font-size:13px;letter-spacing:1.4px;color:#e89b2d;font-weight:700;text-transform:uppercase;">Kombi Empire · Harare</div>
        <h2 style="margin:8px 0 12px;color:#ffffff;">Verify Your Operator Account</h2>
        <p style="line-height:1.5;color:#d6d0c4;">Mhoro ${escapeHtml(params.displayName)}, verify your email to secure your Harare transport empire across phone and desktop.</p>
        <p style="margin:20px 0;"><a href="${escapeHtml(verifyUrl)}" style="display:inline-block;background:#e89b2d;color:#14171c;font-weight:700;padding:12px 20px;border-radius:6px;text-decoration:none;">Verify Email Address</a></p>
        <p style="font-size:12px;color:#a8a298;">Manual code: <code>${escapeHtml(params.token)}</code> (expires in 24 hours).</p>
      </div>
    `;

    return this.deliver({
      to: params.to,
      subject,
      text,
      html,
      kind: 'verify_email',
      token: params.token,
    });
  }

  async sendPasswordResetEmail(params: {
    to: string;
    displayName: string;
    token: string;
    publicBaseUrl: string;
  }): Promise<SentEmailRecord> {
    const resetUrl = `${params.publicBaseUrl}/play/?resetPasswordToken=${encodeURIComponent(params.token)}`;
    const subject = 'Reset your Kombi Empire password';
    const text = [
      `Mhoro ${params.displayName},`,
      '',
      'We received a request to reset your Kombi Empire password. Use the link below within 60 minutes:',
      resetUrl,
      '',
      `Or paste this reset code inside the Account menu: ${params.token}`,
      '',
      'If you did not request a reset, your password remains unchanged.',
    ].join('\n');

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;background:#1a1e24;color:#f5f0e6;padding:24px;border-radius:10px;max-width:560px;margin:0 auto;">
        <div style="font-size:13px;letter-spacing:1.4px;color:#e89b2d;font-weight:700;text-transform:uppercase;">Kombi Empire · Account Security</div>
        <h2 style="margin:8px 0 12px;color:#ffffff;">Reset Your Password</h2>
        <p style="line-height:1.5;color:#d6d0c4;">Use the button below to choose a new password for your Kombi Empire account. This code expires in 60 minutes.</p>
        <p style="margin:20px 0;"><a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#c74b32;color:#ffffff;font-weight:700;padding:12px 20px;border-radius:6px;text-decoration:none;">Reset Password</a></p>
        <p style="font-size:12px;color:#a8a298;">Manual code: <code>${escapeHtml(params.token)}</code></p>
      </div>
    `;

    return this.deliver({
      to: params.to,
      subject,
      text,
      html,
      kind: 'password_reset',
      token: params.token,
    });
  }

  private async deliver(input: Omit<SentEmailRecord, 'sentAtIso' | 'transport'>): Promise<SentEmailRecord> {
    const sentAtIso = new Date().toISOString();
    if (this.transporter && this.smtpConfig) {
      await this.transporter.sendMail({
        from: `"${this.smtpConfig.fromName}" <${this.smtpConfig.fromEmail}>`,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      return { ...input, sentAtIso, transport: 'smtp' };
    }
    const record: SentEmailRecord = {
      ...input,
      sentAtIso,
      transport: 'dev_outbox',
    };
    this.outbox.unshift(record);
    if (this.outbox.length > 50) this.outbox.length = 50;
    return record;
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
