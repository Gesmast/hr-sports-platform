import nodemailer from 'nodemailer';
import { getAdminClient } from '@/lib/supabase/admin';

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  duplicate?: boolean;
  simulated?: boolean;
  error?: string;
}

const SENDERS = {
  INQUIRY: process.env.EMAIL_SENDER_INQUIRY || 'HR Sports <inquiry@thehrsports.com>',
  ORDER: process.env.EMAIL_SENDER_ORDER || 'HR Sports <order@thehrsports.com>',
  SUPPORT: process.env.EMAIL_SENDER_SUPPORT || 'HR Sports <support@thehrsports.com>',
};

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://thehrsports.com';
const PORTAL_URL = process.env.NEXT_PUBLIC_CLIENT_PORTAL_URL || 'https://thehrsports.com/portal';
const LOGO_URL = `${BASE_URL}/logo.png`;

/**
 * Minimal high-trust email wrapper matching the HR Sports OTP email aesthetic
 */
function wrapEmail(title: string, bodyContent: string, actionButton?: { label: string; url: string }): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light only">
  <title>${title}</title>
</head>
<body style="margin:0; padding:0; background-color:#FFFFFF; font-family:Helvetica, Arial, sans-serif; color:#1C1E21;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;">
          <tr>
            <td align="left" style="padding:0 0 28px 0;">
              <a href="${BASE_URL}" target="_blank" style="text-decoration:none;">
                <img src="${LOGO_URL}" alt="HR Sports" width="110" style="display:block; border:0; height:auto;" />
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:0; font-size:14px; line-height:1.55; color:#1C1E21;">
              ${bodyContent}
            </td>
          </tr>
          ${actionButton ? `
          <tr>
            <td align="left" style="padding:24px 0 8px 0;">
              <a href="${actionButton.url}" target="_blank" style="display:inline-block; background-color:#1E40AF; color:#FFFFFF; font-size:14px; font-weight:700; padding:12px 24px; text-decoration:none; border-radius:8px;">
                ${actionButton.label} &rarr;
              </a>
            </td>
          </tr>
          ` : ''}
          <tr>
            <td style="padding:28px 0 0 0; border-bottom:1px solid #E5E7EB;"></td>
          </tr>
          <tr>
            <td align="center" style="padding:20px 0 8px 0; font-size:12px; line-height:1.6; color:#8A8D91;">
              Track updates or reply directly in your <a href="${PORTAL_URL}" style="color:#1E40AF; text-decoration:underline;">Client Portal</a>.
            </td>
          </tr>
          <tr>
            <td align="center" style="font-size:12px; line-height:1.6; color:#8A8D91;">
              HR Sports, Green Building, Block B New Chauburji Park,<br />
              Multan Road, Lahore, Pakistan
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const emailNotifications = {
  /**
   * Core dispatch helper via Mailcow SMTP (mail.thehrsports.com)
   */
  async sendEmail(options: {
    sender: string;
    to: string;
    subject: string;
    html: string;
    emailType: string;
    relatedId?: string;
    idempotencyKey?: string;
  }): Promise<SendEmailResult> {
    const smtpHost = process.env.SMTP_HOST || 'mail.thehrsports.com';
    const smtpPort = Number(process.env.SMTP_PORT || 587);
    const smtpUser = process.env.SMTP_USER || 'noreply@thehrsports.com';
    const smtpPass = process.env.SMTP_PASS || '8686786';

    const displayNameMatch = options.sender.match(/^([^<]+)</);
    const displayName = displayNameMatch ? displayNameMatch[1].trim() : 'HR Sports';
    const smtpFrom = `"${displayName}" <${smtpUser}>`;

    try {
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

      const info = await transporter.sendMail({
        from: smtpFrom,
        to: options.to,
        subject: options.subject,
        html: options.html,
      });

      return { success: true, messageId: info.messageId || `smtp_${Date.now()}` };
    } catch (err: any) {
      console.error('[Mailcow SMTP Email Error]:', err);
      return { success: false, error: err?.message || 'SMTP error' };
    }
  },

  /**
   * 1. Design Mockup Ready for Client Approval
   */
  async sendDesignMockupReady(params: {
    to: string;
    clientName: string;
    referenceId: string;
    garmentType: string;
    designerName?: string;
    portalUrl?: string;
  }): Promise<SendEmailResult> {
    const portalUrl = params.portalUrl || `${PORTAL_URL}/inquiries/${params.referenceId}`;
    const bodyContent = `
      <h1 style="font-size:24px; line-height:1.25; font-weight:700; color:#1C1E21; margin:0 0 18px 0;">Design Proof Ready for Review</h1>
      <p style="font-size:14px; line-height:1.55; margin:0 0 14px 0; color:#1C1E21;">Hi ${params.clientName},</p>
      <p style="font-size:14px; line-height:1.55; margin:0 0 22px 0; color:#1C1E21;"><strong>The HR Sports Design Team</strong> has prepared your design mockup and specifications for Inquiry <strong>#${params.referenceId}</strong> (${params.garmentType}).</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px 0;">
        <tr>
          <td bgcolor="#F0F2F5" style="background-color:#F0F2F5; border-radius:8px; padding:18px 20px;">
            <div style="font-size:11px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:#65676B; margin-bottom:6px;">Next Step: Client Approval</div>
            <p style="margin:0; font-size:13px; color:#1C1E21; line-height:1.55;">Please review the design in your client portal. Once approved, our team will release your formal price quotation.</p>
          </td>
        </tr>
      </table>
    `;

    const html = wrapEmail(`Design Proof Ready — Ref #${params.referenceId}`, bodyContent, {
      label: 'Review & Approve Design',
      url: portalUrl,
    });
    return this.sendEmail({
      sender: SENDERS.INQUIRY,
      to: params.to,
      subject: `Design Proof Ready — Ref #${params.referenceId} | HR Sports`,
      html,
      emailType: 'design_proof_ready',
      relatedId: params.referenceId,
      idempotencyKey: `dash_proof_${params.referenceId}`,
    });
  },

  /**
   * 2. Commercial Quotation Issued
   */
  async sendQuotationIssued(params: {
    to: string;
    clientName: string;
    referenceId: string;
    garmentType: string;
    quantity: number;
    unitPrice: string;
    validUntilIso?: string;
  }): Promise<SendEmailResult> {
    const portalUrl = `${PORTAL_URL}/quotes/${params.referenceId}`;
    const bodyContent = `
      <h2 style="font-size: 18px; font-weight: 700; color: #0F172A; margin-top: 0;">Price Quotation Issued</h2>
      <p>Hello <strong>${params.clientName}</strong>,</p>
      <p>Our pricing desk has issued your formal commercial quote for Inquiry <strong>#${params.referenceId}</strong>.</p>
      <div style="background-color: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; padding: 18px; margin: 18px 0;">
        <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
          <tr style="border-bottom: 1px solid #E2E8F0;"><td style="padding: 6px 0; color: #64748B;">Garment:</td><td style="font-weight: 700; text-align: right; color: #0F172A;">${params.garmentType}</td></tr>
          <tr style="border-bottom: 1px solid #E2E8F0;"><td style="padding: 6px 0; color: #64748B;">Quantity:</td><td style="font-weight: 700; text-align: right; color: #0F172A;">${params.quantity} units</td></tr>
          <tr><td style="padding: 8px 0; color: #64748B; font-size: 14px;">Quoted Price:</td><td style="font-weight: 800; text-align: right; font-size: 18px; color: #059669;">${params.unitPrice}</td></tr>
        </table>
        <div style="margin-top: 14px;">
          <a href="${portalUrl}" class="btn" target="_blank" style="display: inline-block; background-color: #1D4ED8; color: #FFFFFF; font-size: 13px; font-weight: 700; padding: 10px 20px; text-decoration: none; border-radius: 6px;">View & Accept Quote &rarr;</a>
        </div>
      </div>
    `;

    const html = wrapEmail(`Price Quote Issued — Ref #${params.referenceId}`, bodyContent);
    return this.sendEmail({
      sender: SENDERS.INQUIRY,
      to: params.to,
      subject: `Price Quotation Ready — Ref #${params.referenceId} | HR Sports`,
      html,
      emailType: 'quotation_issued',
      relatedId: params.referenceId,
      idempotencyKey: `dash_quote_${params.referenceId}`,
    });
  },

  /**
   * 3. New Staff Message Notification
   */
  async sendNewStaffMessage(params: {
    to: string;
    clientName: string;
    referenceId: string;
    staffName?: string;
    senderName?: string;
    messageSnippet?: string;
    messageText?: string;
  }): Promise<SendEmailResult> {
    const sender = 'The HR Sports Team';
    const textSnippet = params.messageSnippet || params.messageText || 'You have received a new update on your inquiry.';
    const portalUrl = `${PORTAL_URL}/inquiries/${params.referenceId}`;
    const bodyContent = `
      <h1 style="font-size:24px; line-height:1.25; font-weight:700; color:#1C1E21; margin:0 0 18px 0;">New message on Inquiry #${params.referenceId}</h1>
      <p style="font-size:14px; line-height:1.55; margin:0 0 14px 0; color:#1C1E21;">Hi ${params.clientName},</p>
      <p style="font-size:14px; line-height:1.55; margin:0 0 20px 0; color:#1C1E21;"><strong>${sender}</strong> sent you a message regarding your inquiry:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px 0;">
        <tr>
          <td bgcolor="#F0F2F5" style="background-color:#F0F2F5; border-left:4px solid #1E40AF; border-radius:0 8px 8px 0; padding:18px 20px; font-size:14px; line-height:1.6; color:#1C1E21;">
            "${textSnippet}"
          </td>
        </tr>
      </table>
    `;

    const html = wrapEmail(`New Message on #${params.referenceId}`, bodyContent, {
      label: 'Reply in Client Portal',
      url: portalUrl,
    });
    return this.sendEmail({
      sender: SENDERS.SUPPORT,
      to: params.to,
      subject: `New Message on Inquiry #${params.referenceId} | HR Sports`,
      html,
      emailType: 'staff_chat_message',
      relatedId: params.referenceId,
    });
  },

  /**
   * 4. Automated Factory Floor Progress Update Email
   * Triggered whenever an order advances through Cutting, Printing, Stitching, QC, Packing, or Dispatch.
   * Includes optional photo proof and optional custom notes from the shop floor.
   */
  async sendOrderStageUpdate(params: {
    to: string;
    clientName?: string;
    partyName?: string;
    jobNo: number | string;
    product: string;
    quantity: number;
    stageKey: string;
    notes?: string | null;
    photoUrls?: string[] | null;
    trackingCarrier?: string | null;
    trackingNumber?: string | null;
  }): Promise<SendEmailResult> {
    // Stage human-readable titles and plain descriptions (Zero Buzzwords)
    const stageInfo: Record<string, { title: string; desc: string }> = {
      cutting: {
        title: 'Fabric Cutting Underway',
        desc: 'Your fabric rolls have been inspected and precision-cut to your team’s size measurements.',
      },
      printing: {
        title: 'Sublimation Printing & Heat Press',
        desc: 'Colors, team logos, and player numbers are being heat-transferred into the fabric fibers.',
      },
      heattransfer: {
        title: 'Heat Transfer Pressing',
        desc: 'Badges and sponsor crests are being pressed into place.',
      },
      stitching: {
        title: 'Assembly & Stitching',
        desc: 'Our tailors are stitching and sewing your garments together on the production line.',
      },
      qc: {
        title: 'Quality Inspection (QC)',
        desc: 'Our quality team is measuring pieces, checking collar seams, and verifying print sharpness.',
      },
      quality: {
        title: 'Quality Inspection (QC)',
        desc: 'Our quality team is measuring pieces, checking collar seams, and verifying print sharpness.',
      },
      packing: {
        title: 'Packing & Final Press',
        desc: 'Garments have passed inspection, are being steam pressed, poly-bagged, and placed into shipping boxes.',
      },
      dispatch: {
        title: 'Dispatched & Handed to Courier',
        desc: 'Your order has left our factory and is in transit to your delivery address.',
      },
    };

    const normKey = params.stageKey.toLowerCase().replace(/[^a-z]/g, '');
    const currentInfo = stageInfo[normKey] || {
      title: `${params.stageKey} Stage Completed`,
      desc: 'Your order has advanced to the next production step.',
    };

    const isDispatched = normKey === 'dispatch';
    const portalUrl = `${PORTAL_URL}/orders/${params.jobNo}`;

    // Clean 5-Stage Stepper for Email
    const stagesList = [
      { key: 'cutting', label: '1. Cutting' },
      { key: 'printing', label: '2. Printing' },
      { key: 'stitching', label: '3. Stitching' },
      { key: 'qc', label: '4. Quality QC' },
      { key: 'dispatch', label: '5. Dispatch' },
    ];

    let effectiveIdx = 0;
    if (normKey === 'cutting') effectiveIdx = 0;
    else if (normKey === 'printing' || normKey === 'heattransfer') effectiveIdx = 1;
    else if (normKey === 'stitching') effectiveIdx = 2;
    else if (normKey === 'qc' || normKey === 'quality' || normKey === 'packing') effectiveIdx = 3;
    else if (normKey === 'dispatch') effectiveIdx = 4;

    const progressStepsHtml = stagesList.map((st, idx) => {
      const isPast = idx < effectiveIdx;
      const isCurr = idx === effectiveIdx;
      const icon = isPast ? '&#10003;' : isCurr ? '&bull;' : String(idx + 1);
      const bg = isPast ? '#10B981' : isCurr ? '#1D4ED8' : '#E2E8F0';
      const textCol = isPast || isCurr ? '#FFFFFF' : '#64748B';
      const labelCol = isCurr ? '#1D4ED8' : isPast ? '#059669' : '#94A3B8';

      return `
        <td style="text-align: center; padding: 0 4px; vertical-align: top;">
          <div style="display: inline-block; width: 24px; height: 24px; line-height: 24px; border-radius: 50%; background-color: ${bg}; color: ${textCol}; font-size: 11px; font-weight: bold; margin-bottom: 4px;">
            ${icon}
          </div>
          <div style="font-size: 10px; color: ${labelCol}; font-weight: ${isCurr ? '700' : '500'}; line-height: 1.2;">
            ${st.label}
          </div>
        </td>
      `;
    }).join('');

    // Optional Notes Section (Only displayed if floor operator entered notes)
    const optionalNotesHtml = params.notes && params.notes.trim().length > 0 ? `
      <div style="margin-top: 14px; padding: 12px 14px; background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748B; margin-bottom: 4px;">
          Note from Factory Floor:
        </div>
        <div style="font-size: 13px; color: #0F172A; font-style: italic;">
          "${params.notes.trim()}"
        </div>
      </div>
    ` : '';

    // Optional Photos Gallery (Only displayed if photos were uploaded)
    const optionalPhotosHtml = params.photoUrls && params.photoUrls.length > 0 ? `
      <div style="margin-top: 18px;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748B; margin-bottom: 8px;">
          Factory Proof Photos (${params.photoUrls.length}):
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 8px;">
          ${params.photoUrls.map((url) => `
            <a href="${url}" target="_blank" style="display: inline-block; text-decoration: none; border-radius: 8px; overflow: hidden; border: 1px solid #CBD5E1; margin-right: 8px; margin-bottom: 8px;">
              <img src="${url}" alt="Production photo" width="130" height="130" style="object-fit: cover; display: block;" />
            </a>
          `).join('')}
        </div>
      </div>
    ` : '';

    // Courier Tracking Details (For Dispatch)
    const courierHtml = isDispatched && (params.trackingNumber || params.trackingCarrier) ? `
      <div style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 10px; padding: 16px; margin: 18px 0;">
        <div style="font-size: 11px; font-weight: 800; color: #065F46; text-transform: uppercase; margin-bottom: 6px;">
          Air Express Delivery Details
        </div>
        <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
          ${params.trackingCarrier ? `<tr><td style="padding: 3px 0; color: #047857;">Courier Service:</td><td style="font-weight: 700; text-align: right; color: #064E3B;">${params.trackingCarrier}</td></tr>` : ''}
          ${params.trackingNumber ? `<tr><td style="padding: 3px 0; color: #047857;">Tracking Number:</td><td style="font-weight: 800; font-family: monospace; text-align: right; color: #064E3B; font-size: 14px;">${params.trackingNumber}</td></tr>` : ''}
        </table>
      </div>
    ` : '';

    const bodyContent = `
      <h2 style="font-size: 20px; font-weight: 800; color: #0F172A; margin-top: 0; letter-spacing: -0.3px;">
        ${isDispatched ? 'Your Order Is on Its Way!' : `Production Update: ${currentInfo.title}`}
      </h2>
      <p style="font-size: 14px; color: #475569; margin: 6px 0 16px 0;">
        Hello <strong>${params.clientName || params.partyName || 'Customer'}</strong>,
      </p>
      <p style="font-size: 14px; color: #475569; line-height: 1.6;">
        Here is a quick production update on Order <strong>#${params.jobNo}</strong> (${params.product}, ${params.quantity} pieces).
      </p>

      <!-- Stepper Progress Bar -->
      <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px 8px; margin: 20px 0;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            ${progressStepsHtml}
          </tr>
        </table>
      </div>

      <!-- Current Station Details Card -->
      <div style="background-color: #FFFFFF; border: 1px solid #E2E8F0; border-left: 4px solid #1D4ED8; border-radius: 8px; padding: 16px; margin: 18px 0;">
        <div style="font-size: 11px; text-transform: uppercase; color: #1D4ED8; font-weight: 800; letter-spacing: 0.5px;">Current Station</div>
        <div style="font-size: 16px; font-weight: 800; color: #0F172A; margin: 4px 0 6px 0;">${currentInfo.title}</div>
        <div style="font-size: 13px; color: #475569; line-height: 1.5;">${currentInfo.desc}</div>

        ${optionalNotesHtml}
        ${optionalPhotosHtml}
      </div>

      ${courierHtml}

      <div style="margin: 24px 0 10px 0; text-align: left;">
        <a href="${portalUrl}" class="btn" target="_blank" style="display: inline-block; background-color: #1D4ED8; color: #FFFFFF; font-size: 13px; font-weight: 700; padding: 12px 24px; text-decoration: none; border-radius: 8px;">
          Open Live Order Tracking &rarr;
        </a>
      </div>
    `;

    const html = wrapEmail(`Order Update: ${currentInfo.title} — Job #${params.jobNo}`, bodyContent);

    return this.sendEmail({
      sender: SENDERS.ORDER,
      to: params.to,
      subject: `Order Update: ${currentInfo.title} — Job #${params.jobNo} | HR Sports`,
      html,
      emailType: 'order_stage_update',
      relatedId: String(params.jobNo),
      idempotencyKey: `dash_order_${params.jobNo}_${normKey}_${Date.now()}`,
    });
  },
};
