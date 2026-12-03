import { emailNotifications } from './resend';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://thehrsports.com';
const LOGO_URL = `${BASE_URL}/logo.png`;
const ORDER_SENDER = process.env.EMAIL_SENDER_ORDER || 'HR Sports <order@thehrsports.com>';

function wrapMinimalEmail(
  title: string,
  bodyContent: string,
  actionButton?: { label: string; url: string }
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light only">
  <title>${title}</title>
</head>
<body style="margin:0; padding:0; background-color:#FFFFFF; font-family:Helvetica, Arial, sans-serif; color:#1D1D1F;">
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
            <td style="font-size:15px; line-height:1.6; color:#1D1D1F;">
              ${bodyContent}
              ${
                actionButton
                  ? `<div style="margin:28px 0;">
                      <a href="${actionButton.url}" target="_blank" style="display:inline-block; background-color:#1E40AF; color:#FFFFFF; font-size:14px; font-weight:600; text-decoration:none; padding:12px 24px; border-radius:8px;">
                        ${actionButton.label}
                      </a>
                    </div>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding-top:28px; border-top:1px solid #E5E7EB; font-size:12px; color:#6E6E73; line-height:1.5;">
              <p style="margin:0;">HR Sports Manufacturing • Lahore, Pakistan</p>
              <p style="margin:4px 0 0 0;">This is an automated message from order@thehrsports.com. Please do not reply directly.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendOrderConfirmedEmail(params: {
  to: string;
  customerName: string;
  orderNumber: string;
  itemsTotal: number;
  shippingTotal: number;
  totalAmount: number;
  depositAmount?: number | null;
}) {
  const portalUrl = `${BASE_URL}/portal/orders/${encodeURIComponent(params.orderNumber)}`;
  const body = `
    <p style="margin:0 0 16px 0;">Hello ${params.customerName || 'there'},</p>
    <p style="margin:0 0 16px 0;">
      Your order <strong>#${params.orderNumber}</strong> has passed our material availability check and is now confirmed.
    </p>
    <div style="background-color:#F0F2F5; border-radius:8px; padding:16px; margin:20px 0;">
      <p style="margin:0 0 8px 0; font-size:12px; text-transform:uppercase; letter-spacing:0.06em; color:#6E6E73; font-weight:600;">
        Status: Order Confirmed
      </p>
      <table style="width:100%; border-collapse:collapse; font-size:14px; color:#1D1D1F;">
        <tr><td style="padding:4px 0; color:#6E6E73;">Items Subtotal</td><td style="padding:4px 0; text-align:right;">$${params.itemsTotal.toFixed(2)} USD</td></tr>
        <tr><td style="padding:4px 0; color:#6E6E73;">Shipping</td><td style="padding:4px 0; text-align:right;">$${params.shippingTotal.toFixed(2)} USD</td></tr>
        <tr><td style="padding:6px 0 0 0; border-top:1px solid #D1D5DB; font-weight:600;">Total Amount</td><td style="padding:6px 0 0 0; border-top:1px solid #D1D5DB; text-align:right; font-weight:600;">$${params.totalAmount.toFixed(2)} USD</td></tr>
        ${
          params.depositAmount && params.depositAmount > 0
            ? `<tr><td style="padding:4px 0; color:#6E6E73;">Deposit Requested</td><td style="padding:4px 0; text-align:right; font-weight:600;">$${params.depositAmount.toFixed(2)} USD</td></tr>`
            : ''
        }
      </table>
    </div>
    <p style="margin:0 0 16px 0; font-size:14px; color:#6E6E73;">
      You can view your confirmed order details and next steps in the client portal.
    </p>
    <p style="margin:24px 0 0 0;">The HR Sports Team</p>
  `;

  return emailNotifications.sendEmail({
    sender: ORDER_SENDER,
    to: params.to,
    subject: `Order Confirmed - #${params.orderNumber} | HR Sports`,
    html: wrapMinimalEmail(`Order Confirmed - #${params.orderNumber}`, body, {
      label: 'View order',
      url: portalUrl,
    }),
    emailType: 'order_confirmed',
    relatedId: params.orderNumber,
  });
}

export async function sendOrderActionNeededEmail(params: {
  to: string;
  customerName: string;
  orderNumber: string;
  holdNote: string;
}) {
  const portalUrl = `${BASE_URL}/portal/orders/${encodeURIComponent(params.orderNumber)}`;
  const body = `
    <p style="margin:0 0 16px 0;">Hello ${params.customerName || 'there'},</p>
    <p style="margin:0 0 16px 0;">
      Our factory team reviewed your order request <strong>#${params.orderNumber}</strong> and has a quick material update for you before we confirm.
    </p>
    <div style="background-color:#F0F2F5; border-radius:8px; padding:16px; margin:20px 0;">
      <p style="margin:0 0 6px 0; font-size:12px; text-transform:uppercase; letter-spacing:0.06em; color:#6E6E73; font-weight:600;">
        Status: Action Needed
      </p>
      <p style="margin:0; font-size:14px; color:#1D1D1F;">${params.holdNote}</p>
    </div>
    <p style="margin:0 0 16px 0; font-size:14px; color:#6E6E73;">
      Please open your portal to accept the suggested option or decline the request within 7 days.
    </p>
    <p style="margin:24px 0 0 0;">The HR Sports Team</p>
  `;

  return emailNotifications.sendEmail({
    sender: ORDER_SENDER,
    to: params.to,
    subject: `Action Needed on Order #${params.orderNumber} | HR Sports`,
    html: wrapMinimalEmail(`Action Needed on Order #${params.orderNumber}`, body, {
      label: 'Review options',
      url: portalUrl,
    }),
    emailType: 'order_action_needed',
    relatedId: params.orderNumber,
  });
}

export async function sendOrderDeclinedEmail(params: {
  to: string;
  customerName: string;
  orderNumber: string;
  reason: string;
}) {
  const portalUrl = `${BASE_URL}/portal/orders/${encodeURIComponent(params.orderNumber)}`;
  const body = `
    <p style="margin:0 0 16px 0;">Hello ${params.customerName || 'there'},</p>
    <p style="margin:0 0 16px 0;">
      Thank you for your order request <strong>#${params.orderNumber}</strong>. Unfortunately, we are unable to fulfill this request at the moment.
    </p>
    <div style="background-color:#F0F2F5; border-radius:8px; padding:16px; margin:20px 0;">
      <p style="margin:0 0 6px 0; font-size:12px; text-transform:uppercase; letter-spacing:0.06em; color:#6E6E73; font-weight:600;">
        Status: Unable to Fulfill
      </p>
      <p style="margin:0; font-size:14px; color:#1D1D1F;">${params.reason}</p>
    </div>
    <p style="margin:0 0 16px 0; font-size:14px; color:#6E6E73;">
      No payment was charged. You are welcome to choose another design from our catalog or submit a custom request.
    </p>
    <p style="margin:24px 0 0 0;">The HR Sports Team</p>
  `;

  return emailNotifications.sendEmail({
    sender: ORDER_SENDER,
    to: params.to,
    subject: `Order Request Update - #${params.orderNumber} | HR Sports`,
    html: wrapMinimalEmail(`Order Request Update - #${params.orderNumber}`, body, {
      label: 'View order',
      url: portalUrl,
    }),
    emailType: 'order_declined',
    relatedId: params.orderNumber,
  });
}

export async function sendPaymentReceivedProductionEmail(params: {
  to: string;
  customerName: string;
  orderNumber: string;
  jobNo?: number | string;
}) {
  const portalUrl = `${BASE_URL}/portal/orders/${encodeURIComponent(params.orderNumber)}`;
  const body = `
    <p style="margin:0 0 16px 0;">Hello ${params.customerName || 'there'},</p>
    <p style="margin:0 0 16px 0;">
      Your order <strong>#${params.orderNumber}</strong> has entered production at our Lahore facility.
    </p>
    <div style="background-color:#F0F2F5; border-radius:8px; padding:16px; margin:20px 0;">
      <p style="margin:0 0 6px 0; font-size:12px; text-transform:uppercase; letter-spacing:0.06em; color:#6E6E73; font-weight:600;">
        Status: In Production
      </p>
      ${
        params.jobNo
          ? `<p style="margin:0; font-size:14px; color:#1D1D1F;">Production Batch: #${params.jobNo}</p>`
          : ''
      }
    </div>
    <p style="margin:0 0 16px 0; font-size:14px; color:#6E6E73;">
      You can follow each stage of production directly in your client portal.
    </p>
    <p style="margin:24px 0 0 0;">The HR Sports Team</p>
  `;

  return emailNotifications.sendEmail({
    sender: ORDER_SENDER,
    to: params.to,
    subject: `Production Started - #${params.orderNumber} | HR Sports`,
    html: wrapMinimalEmail(`Production Started - #${params.orderNumber}`, body, {
      label: 'Track order',
      url: portalUrl,
    }),
    emailType: 'order_in_production',
    relatedId: params.orderNumber,
  });
}
