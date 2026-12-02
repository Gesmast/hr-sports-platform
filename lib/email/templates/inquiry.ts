import { EMAIL_CONFIG } from '../config';
import { renderEmailLayout } from '../layout';

export interface InquiryConfirmationData {
  referenceId: string;
  clientName: string;
  contactEmail: string;
  garmentType: string;
  quantity: number;
  fabricSpec: string;
  targetDate?: string;
  attachedFilesCount: number;
  expiringFileLinks?: Array<{ name: string; url: string; sizeMb: string }>;
}

export function renderInquiryConfirmationEmail(data: InquiryConfirmationData): string {
  const portalUrl = `${EMAIL_CONFIG.CLIENT_PORTAL_URL}/inquiries/${data.referenceId}`;

  const filesHtml = data.expiringFileLinks && data.expiringFileLinks.length > 0
    ? `
      <div style="margin-top: 16px;">
        <p style="font-size: 13px; font-weight: 600; color: #18181B; margin: 0 0 8px 0;">Attached Production & Tech Pack Files:</p>
        <ul style="margin: 0; padding-left: 20px; font-size: 13px; color: #3F3F46;">
          ${data.expiringFileLinks.map((f) => `
            <li style="margin-bottom: 6px;">
              <a href="${f.url}" target="_blank" style="color: #059669; font-weight: 600; text-decoration: underline;">
                ${f.name}
              </a>
              <span style="color: #71717A; font-size: 12px;"> (${f.sizeMb} MB &bull; Secure 7-day link)</span>
            </li>
          `).join('')}
        </ul>
      </div>
    `
    : data.attachedFilesCount > 0
    ? `<p style="font-size: 13px; color: #3F3F46; margin-top: 14px;"><strong>Attached Files:</strong> ${data.attachedFilesCount} tech pack and design files are attached directly to this email.</p>`
    : '';

  const contentHtml = `
    <h1 style="font-size:24px; line-height:1.25; font-weight:700; color:#1C1E21; margin:0 0 18px 0;">
      We received your inquiry
    </h1>

    <p style="font-size:14px; line-height:1.55; margin:0 0 14px 0; color:#1C1E21;">
      Hi ${data.clientName},
    </p>

    <p style="font-size:14px; line-height:1.55; margin:0 0 22px 0; color:#1C1E21;">
      Thanks! We've sent your order details to our production team. They're now checking your design and sizes, and we'll be in touch soon.
    </p>

    <!-- Reference ID Box (OTP Minimal Style) -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px 0;">
      <tr>
        <td align="center" bgcolor="#F0F2F5" style="background-color:#F0F2F5; border-radius:8px; padding:18px 16px;">
          <div style="font-size:11px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:#65676B; margin-bottom:6px;">
            Inquiry Reference
          </div>
          <div style="font-family:Consolas, 'SF Mono', Menlo, monospace; font-size:28px; line-height:1.2; font-weight:700; letter-spacing:4px; color:#1E40AF;">
            #${data.referenceId}
          </div>
        </td>
      </tr>
    </table>

    <!-- Summary Table -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F0F2F5; border-radius:8px; padding:16px 18px; margin:0 0 20px 0;">
      <tr>
        <td>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size:13px;">
            <tr>
              <td style="padding:6px 0; color:#65676B;">Garment Type</td>
              <td style="padding:6px 0; font-weight:700; text-align:right; color:#1C1E21;">${data.garmentType}</td>
            </tr>
            <tr>
              <td style="padding:6px 0; color:#65676B; border-top:1px solid #E4E6EB;">Quantity</td>
              <td style="padding:6px 0; font-weight:700; text-align:right; color:#1C1E21; border-top:1px solid #E4E6EB;">${data.quantity.toLocaleString()} units</td>
            </tr>
            <tr>
              <td style="padding:6px 0; color:#65676B; border-top:1px solid #E4E6EB;">Fabric</td>
              <td style="padding:6px 0; font-weight:700; text-align:right; color:#1C1E21; border-top:1px solid #E4E6EB;">${data.fabricSpec || 'Standard Technical Poly'}</td>
            </tr>
            ${data.targetDate ? `
            <tr>
              <td style="padding:6px 0; color:#65676B; border-top:1px solid #E4E6EB;">Target Delivery</td>
              <td style="padding:6px 0; font-weight:700; text-align:right; color:#1C1E21; border-top:1px solid #E4E6EB;">${data.targetDate}</td>
            </tr>
            ` : ''}
          </table>
          ${filesHtml}
        </td>
      </tr>
    </table>

    <p style="font-size:14px; color:#1C1E21; line-height:1.55; margin:0;">
      You can track your inquiry, view mockups, and chat with our team anytime in the Client Portal using this email address (${data.contactEmail}).
    </p>
  `;

  return renderEmailLayout({
    title: `Inquiry Received — Ref #${data.referenceId} | HR Sports`,
    previewText: `Your manufacturing inquiry #${data.referenceId} has been received.`,
    contentHtml,
    isNoReply: true,
    portalLink: {
      url: portalUrl,
      label: 'Open Inquiry in Client Portal',
    },
  });
}

export function renderDesignProofReadyEmail(params: {
  clientName: string;
  referenceId: string;
  garmentType: string;
  designerName: string;
}): string {
  const portalUrl = `${EMAIL_CONFIG.CLIENT_PORTAL_URL}/inquiries/${params.referenceId}`;

  const contentHtml = `
    <h1 style="font-size: 20px; font-weight: 800; color: #111111; margin: 0 0 16px 0;">
      Your 3D design proof is ready for review
    </h1>

    <p style="font-size: 15px; margin: 0 0 16px 0; color: #27272A;">
      Hello <strong>${params.clientName}</strong>,
    </p>

    <p style="font-size: 14px; margin: 0 0 20px 0; color: #3F3F46; line-height: 1.6;">
      Our pattern designer <strong>${params.designerName}</strong> has prepared your vector mockups and color codes for Inquiry <strong>#${params.referenceId}</strong> (${params.garmentType}).
    </p>

    <div class="notice-box" style="background-color: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; padding: 18px; margin: 20px 0;">
      <h3 style="font-size: 13px; font-weight: 700; text-transform: uppercase; margin: 0 0 8px 0; color: #0F172A;">
        Next Step: Client Approval
      </h3>
      <p style="font-size: 13px; color: #475569; margin: 0 0 16px 0; line-height: 1.5;">
        Please inspect the artwork, logo sizing, and seam alignment. Once you click approve in your portal, our accounts desk will calculate and release your formal quotation.
      </p>
      <a href="${portalUrl}" class="btn-primary" target="_blank" style="background-color: #111111; color: #FFFFFF; font-size: 13px; font-weight: 700; padding: 12px 22px; text-decoration: none; border-radius: 6px; display: inline-block;">
        Review Proof & Approve Design &rarr;
      </a>
    </div>
  `;

  return renderEmailLayout({
    title: `3D Design Proof Ready — Ref #${params.referenceId} | HR Sports`,
    previewText: `Your design proof for #${params.referenceId} is ready for approval.`,
    contentHtml,
    isNoReply: true,
  });
}

export function renderDesignApprovalConfirmedEmail(params: {
  clientName: string;
  referenceId: string;
  garmentType: string;
}): string {
  const portalUrl = `${EMAIL_CONFIG.CLIENT_PORTAL_URL}/inquiries/${params.referenceId}`;

  const contentHtml = `
    <h1 style="font-size: 20px; font-weight: 800; color: #111111; margin: 0 0 16px 0;">
      Design approved — Moving to commercial quotation
    </h1>

    <p style="font-size: 15px; margin: 0 0 16px 0; color: #27272A;">
      Hello <strong>${params.clientName}</strong>,
    </p>

    <p style="font-size: 14px; margin: 0 0 20px 0; color: #3F3F46; line-height: 1.6;">
      Thank you for approving the digital artwork for Inquiry <strong>#${params.referenceId}</strong> (${params.garmentType}). Your design file has been locked for production and forwarded to our pricing desk.
    </p>

    <div class="notice-box" style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 6px; padding: 16px; margin: 20px 0;">
      <p style="font-size: 13px; color: #065F46; margin: 0; font-weight: 600;">
        Artwork Status: Approved and Locked
      </p>
      <p style="font-size: 13px; color: #047857; margin: 4px 0 0 0;">
        Our accounts manager is calculating your final per-unit pricing based on fabric consumption and order volume.
      </p>
    </div>
  `;

  return renderEmailLayout({
    title: `Design Approved — Ref #${params.referenceId} | HR Sports`,
    previewText: `Design approved for #${params.referenceId}. Quotation is being prepared.`,
    contentHtml,
    isNoReply: true,
    portalLink: {
      url: portalUrl,
      label: 'View Inquiry in Portal',
    },
  });
}

export function renderQuotationIssuedEmail(params: {
  clientName: string;
  referenceId: string;
  garmentType: string;
  quantity: number;
  unitPrice: string;
  totalPrice?: string;
  validUntilIso: string;
  formattedExpiryText: string;
}): string {
  const portalUrl = `${EMAIL_CONFIG.CLIENT_PORTAL_URL}/quotes/${params.referenceId}`;
  const countdownGifUrl = `${EMAIL_CONFIG.APP_URL}/api/quote/countdown?expires=${encodeURIComponent(params.validUntilIso)}`;

  const contentHtml = `
    <h1 style="font-size: 20px; font-weight: 800; color: #111111; margin: 0 0 16px 0;">
      Your formal commercial quote has been issued
    </h1>

    <p style="font-size: 15px; margin: 0 0 16px 0; color: #27272A;">
      Hello <strong>${params.clientName}</strong>,
    </p>

    <p style="font-size: 14px; margin: 0 0 20px 0; color: #3F3F46; line-height: 1.6;">
      Our commercial desk has calculated your official factory quotation for Inquiry <strong>#${params.referenceId}</strong>.
    </p>

    <div style="background-color: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; padding: 20px; margin: 20px 0;">
      <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
        <tr style="border-bottom: 1px solid #E2E8F0;">
          <td style="padding: 8px 0; color: #64748B;">Garment Specification:</td>
          <td style="padding: 8px 0; font-weight: 700; text-align: right; color: #0F172A;">${params.garmentType}</td>
        </tr>
        <tr style="border-bottom: 1px solid #E2E8F0;">
          <td style="padding: 8px 0; color: #64748B;">Order Volume:</td>
          <td style="padding: 8px 0; font-weight: 700; text-align: right; color: #0F172A;">${params.quantity.toLocaleString()} units</td>
        </tr>
        <tr>
          <td style="padding: 10px 0 0 0; color: #64748B; font-size: 14px;">Quoted Unit Price:</td>
          <td style="padding: 10px 0 0 0; font-weight: 800; text-align: right; font-size: 20px; color: #059669;">${params.unitPrice}</td>
        </tr>
      </table>

      <!-- Dynamic Server-Generated Countdown GIF Timer -->
      <div style="margin: 22px 0 14px 0; text-align: center;">
        <img src="${countdownGifUrl}" alt="24-Hour Price Lock Countdown" width="360" height="64" style="max-width: 100%; height: auto; border-radius: 6px; display: inline-block;" />
      </div>

      <div style="text-align: center; font-size: 12px; color: #64748B; margin-bottom: 16px;">
        <strong>Price Lock Guaranteed Until:</strong> ${params.formattedExpiryText}
      </div>

      <div style="text-align: center;">
        <a href="${portalUrl}" class="btn-accent" target="_blank" style="background-color: #059669; color: #FFFFFF; font-size: 14px; font-weight: 700; padding: 13px 26px; text-decoration: none; border-radius: 6px; display: inline-block;">
          Review & Lock Order in Portal &rarr;
        </a>
      </div>
    </div>

    <p style="font-size: 12px; color: #71717A; line-height: 1.5; margin: 16px 0 0 0;">
      Note: Raw yarn, sublimation dye, and international sea/air freight exchange rates are guaranteed for 24 hours from release. Locking your order secures your spot on the cutting floor.
    </p>
  `;

  return renderEmailLayout({
    title: `Commercial Quotation Issued — Ref #${params.referenceId} | HR Sports`,
    previewText: `Your quote for #${params.referenceId} is ready: ${params.unitPrice}/unit with 24-hour price lock.`,
    contentHtml,
    isNoReply: true,
  });
}

export function renderStaffMessageAlertEmail(params: {
  clientName: string;
  referenceId: string;
  senderName: string;
  messageText: string;
}): string {
  const portalUrl = `${EMAIL_CONFIG.CLIENT_PORTAL_URL}/inquiries/${params.referenceId}`;

  const contentHtml = `
    <h1 style="font-size:24px; line-height:1.25; font-weight:700; color:#1C1E21; margin:0 0 18px 0;">
      New message on Inquiry #${params.referenceId}
    </h1>

    <p style="font-size:14px; line-height:1.55; margin:0 0 14px 0; color:#1C1E21;">
      Hi ${params.clientName},
    </p>

    <p style="font-size:14px; line-height:1.55; margin:0 0 20px 0; color:#1C1E21;">
      <strong>${params.senderName}</strong> from HR Sports sent you a message regarding your inquiry:
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px 0;">
      <tr>
        <td bgcolor="#F0F2F5" style="background-color:#F0F2F5; border-left:4px solid #1E40AF; border-radius:0 8px 8px 0; padding:18px 20px; font-size:14px; line-height:1.6; color:#1C1E21;">
          "${params.messageText}"
        </td>
      </tr>
    </table>

    <p style="font-size:13px; color:#65676B; line-height:1.55; margin:0 0 4px 0;">
      Replies by email are not monitored. Click below to reply directly in your Client Portal.
    </p>
  `;

  return renderEmailLayout({
    title: `New Message from ${params.senderName} (Ref #${params.referenceId}) | HR Sports`,
    previewText: `New message on Inquiry #${params.referenceId}: "${params.messageText.substring(0, 80)}..."`,
    contentHtml,
    isNoReply: true,
    portalLink: {
      url: portalUrl,
      label: 'Reply in Client Portal',
    },
  });
}
