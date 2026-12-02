import nodemailer, { type SendMailOptions } from 'nodemailer';
import { createAdminClient } from '@/lib/supabase/server';
import { EMAIL_CONFIG, EMAIL_SENDERS } from './config';
import { htmlToPlainText } from './layout';

export interface EmailAttachment {
  filename: string;
  content?: string; // base64 string
  path?: string;    // url or file path
}

export interface SendEmailOptions {
  emailType: string;
  sender: string;
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  relatedId?: string;
  idempotencyKey?: string;
  attachments?: EmailAttachment[];
  metadata?: Record<string, any>;
}

export interface SendEmailResponse {
  success: boolean;
  messageId?: string;
  duplicate?: boolean;
  simulated?: boolean;
  error?: string;
}

/**
 * Enterprise Email Delivery Service with Idempotency and Audit Logging
 */
export async function sendPlatformEmail(options: SendEmailOptions): Promise<SendEmailResponse> {
  const {
    emailType,
    sender,
    to,
    subject,
    html,
    replyTo,
    relatedId,
    idempotencyKey,
    attachments,
    metadata = {},
  } = options;

  const recipientStr = Array.isArray(to) ? to.join(', ') : to;
  const smtpHost = process.env.SMTP_HOST || 'mail.thehrsports.com';
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpUser = process.env.SMTP_USER || 'noreply@thehrsports.com';
  const smtpPass = process.env.SMTP_PASS || '8686786';

  // Extract display name from sender (e.g. "HR Sports Inquiries <inquiry@...>" -> "HR Sports Inquiries")
  // and send via authenticated Mailcow mailbox so Postfix sender_login_maps always accepts it.
  const displayNameMatch = sender.match(/^([^<]+)</);
  const displayName = displayNameMatch ? displayNameMatch[1].trim() : 'HR Sports';
  const smtpFrom = `"${displayName}" <${smtpUser}>`;

  // 1. Idempotency Check: prevent duplicate email sends on retries / double-clicks
  let supabaseAdmin: any = null;
  try {
    supabaseAdmin = createAdminClient();
  } catch (err) {
    console.warn('[EmailService] Supabase admin client unavailable for email log:', err);
  }

  if (idempotencyKey && supabaseAdmin) {
    try {
      const { data: existingLog } = await supabaseAdmin
        .from('email_log')
        .select('id, status, provider_message_id')
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle();

      if (existingLog && existingLog.status === 'sent') {
        console.log(`[EmailService] Idempotency match: Email ${idempotencyKey} already sent (${existingLog.provider_message_id}). Skipping duplicate.`);
        return {
          success: true,
          messageId: existingLog.provider_message_id,
          duplicate: true,
        };
      }
    } catch (checkErr) {
      console.warn('[EmailService] Error checking idempotency:', checkErr);
    }
  }

  // 2. Dispatch via Mailcow SMTP (mail.thehrsports.com)
  try {
    const text = htmlToPlainText(html);

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      tls: {
        rejectUnauthorized: false,
      },
    });

    const mailOptions: SendMailOptions = {
      from: smtpFrom,
      to: Array.isArray(to) ? to.join(', ') : to,
      subject,
      html,
      text,
    };

    if (replyTo) {
      mailOptions.replyTo = replyTo;
    }

    if (attachments && attachments.length > 0) {
      mailOptions.attachments = attachments.map((att) => ({
        filename: att.filename,
        content: att.content ? Buffer.from(att.content, 'base64') : undefined,
        path: att.path,
      }));
    }

    const info = await transporter.sendMail(mailOptions);
    const messageId = info.messageId || `smtp_${Date.now()}`;

    // 3. Record successful dispatch in email_log
    if (supabaseAdmin) {
      try {
        await supabaseAdmin.from('email_log').insert({
          email_type: emailType,
          sender: smtpFrom,
          recipient: recipientStr,
          subject,
          related_id: relatedId || null,
          idempotency_key: idempotencyKey || null,
          status: 'sent',
          provider_message_id: messageId,
          metadata,
        });
      } catch (logErr) {
        console.warn('[EmailService] Failed to insert email_log:', logErr);
      }
    }

    return { success: true, messageId };
  } catch (smtpErr: any) {
    const errMsg = smtpErr?.message || 'SMTP error while sending via Mailcow';
    console.error(`[EmailService SMTP Error] ${emailType} to ${recipientStr}:`, smtpErr);

    if (supabaseAdmin) {
      try {
        await supabaseAdmin.from('email_log').insert({
          email_type: emailType,
          sender: smtpFrom,
          recipient: recipientStr,
          subject,
          related_id: relatedId || null,
          idempotency_key: idempotencyKey || null,
          status: 'failed',
          error: errMsg,
          metadata,
        });
      } catch {}
    }

    return { success: false, error: errMsg };
  }
}

/**
 * Resolve the owner-configured Support recipient from hrsg_settings
 */
export async function getSupportRecipientEmail(): Promise<string> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from('hrsg_settings')
      .select('value')
      .eq('key', 'support_email_recipient')
      .maybeSingle();

    if (data?.value && data.value.includes('@')) {
      return data.value.trim();
    }
  } catch (err) {
    console.warn('[EmailService] Could not read support_email_recipient from settings:', err);
  }

  return EMAIL_CONFIG.DEFAULT_SUPPORT_RECIPIENT;
}
