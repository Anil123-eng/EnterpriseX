/**
 * Email Service - SMTP-based email sending with template support
 *
 * Supports sending emails via SMTP with configurable host/port,
 * template-based rendering, and optional attachments.
 * All errors are caught and safe messages returned to callers.
 */

import fs from 'fs';
import path from 'path';
import { logger } from '../../lib/logger';

interface SmtpConfig {
  host: string;
  port: number;
  user?: string;
  pass?: string;
  from: string;
  secure?: boolean;
}

interface EmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  attachments?: Array<{
    filename: string;
    contentType?: string;
    content: Buffer | string;
  }>;
}

interface TemplateContext {
  [key: string]: unknown;
}

interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export class EmailService {
  private config: SmtpConfig;
  private transporter: any = null;

  constructor(config: SmtpConfig) {
    this.config = config;
  }

  /**
   * Lazily initialize the SMTP transporter.
   * nodemailer is an optional dependency - loaded only when needed.
   */
  private getTransporter(): any {
    if (this.transporter) {
      return this.transporter;
    }
    try {
      // nodemailer is an optional dependency (email integration is opt-in)
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nodemailer = require('nodemailer');
      this.transporter = nodemailer.createTransport({
        host: this.config.host,
        port: this.config.port,
        secure: this.config.secure || false,
        auth: this.config.user && this.config.pass
          ? { user: this.config.user, pass: this.config.pass }
          : undefined,
      });
      return this.transporter;
    } catch (err) {
      throw new Error('Email transport not available: nodemailer is not installed');
    }
  }

  /**
   * Render a template string by replacing {{key}} placeholders with context values.
   */
  private renderTemplate(template: string, context: TemplateContext): string {
    let rendered = template;
    for (const [key, value] of Object.entries(context)) {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      rendered = rendered.replace(regex, String(value));
    }
    return rendered;
  }

  /**
   * Load an email template from the templates directory.
   */
  private loadTemplate(templateName: string): string | null {
    const templatePath = path.join(__dirname, 'templates', `${templateName}.html`);
    try {
      return fs.readFileSync(templatePath, 'utf8');
    } catch {
      return null;
    }
  }

  /**
   * Send an email with optional template rendering and attachments.
   * Returns a safe result object - never throws to the caller.
   */
  async send(options: EmailOptions): Promise<EmailResult> {
    // Validate required fields
    if (!options.to || typeof options.to !== 'string' || !options.to.includes('@')) {
      return { success: false, error: 'Invalid recipient email address' };
    }
    if (!options.subject || typeof options.subject !== 'string' || options.subject.trim().length === 0) {
      return { success: false, error: 'Subject is required' };
    }

    try {
      const transporter = this.getTransporter();

      const mailOptions: any = {
        from: this.config.from,
        to: options.to,
        subject: options.subject,
      };

      if (options.text) {
        mailOptions.text = options.text;
      }
      if (options.html) {
        mailOptions.html = options.html;
      }
      if (options.attachments && options.attachments.length > 0) {
        mailOptions.attachments = options.attachments.map((a) => ({
          filename: a.filename,
          contentType: a.contentType || 'application/octet-stream',
          content: a.content,
        }));
      }

      const info = await transporter.sendMail(mailOptions);

      return {
        success: true,
        messageId: info.messageId,
      };
    } catch (err: any) {
      // Log internally but return safe error to caller
      logger.error('[EmailService] Send failed', { error: err.message });
      return {
        success: false,
        error: 'Failed to send email',
      };
    }
  }

  /**
   * Send a templated email (e.g., invoice, approval request, notification).
   * Renders the template with context before sending.
   */
  async sendTemplate(
    templateName: string,
    to: string,
    subject: string,
    context: TemplateContext,
    attachments?: EmailOptions['attachments']
  ): Promise<EmailResult> {
    const template = this.loadTemplate(templateName);
    if (!template) {
      return { success: false, error: `Template not found: ${templateName}` };
    }

    const html = this.renderTemplate(template, context);
    const text = this.renderTemplate(template.replace(/<[^>]*>/g, ''), context);

    return this.send({ to, subject, html, text, attachments });
  }

  /**
   * Send an invoice email with optional PDF attachment.
   */
  async sendInvoice(
    to: string,
    invoiceNumber: string,
    amount: number,
    context: TemplateContext,
    pdfAttachment?: Buffer
  ): Promise<EmailResult> {
    const attachments = pdfAttachment
      ? [{
          filename: `invoice-${invoiceNumber}.pdf`,
          contentType: 'application/pdf',
          content: pdfAttachment,
        }]
      : undefined;

    return this.sendTemplate(
      'invoice',
      to,
      `Invoice ${invoiceNumber}`,
      { ...context, invoiceNumber, amount },
      attachments
    );
  }

  /**
   * Send an approval request email.
   */
  async sendApprovalRequest(
    to: string,
    requestId: string,
    approverName: string,
    context: TemplateContext
  ): Promise<EmailResult> {
    return this.sendTemplate(
      'approval_request',
      to,
      `Approval Request #${requestId}`,
      { ...context, requestId, approverName }
    );
  }

  /**
   * Verify SMTP connection without sending an email.
   * Returns safe result - never throws.
   */
  async verifyConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      const transporter = this.getTransporter();
      await transporter.verify();
      return { success: true };
    } catch (err: any) {
      logger.error('[EmailService] Connection verify failed', { error: err.message });
      return { success: false, error: 'SMTP connection verification failed' };
    }
  }
}

/**
 * Create an EmailService instance from environment variables.
 * Returns null if SMTP is not configured.
 */
export function createEmailServiceFromEnv(): EmailService | null {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM;

  if (!host || !from) {
    return null;
  }

  return new EmailService({
    host,
    port,
    user,
    pass,
    from,
    secure: process.env.SMTP_SECURE === 'true',
  });
}
