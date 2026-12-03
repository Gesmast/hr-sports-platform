import { renderEmailLayout } from '@/lib/email/layout';
import { EMAIL_CONFIG, EMAIL_SENDERS } from '@/lib/email/config';
import { sendPlatformEmail } from '@/lib/email/service';

interface OrderReceivedEmailParams {
  to: string;
  customerName: string;
  orderNumber: string;
  designTitle: string;
  designSku: string;
  colorwayName: string;
  fabricName: string;
  quantity: number;
  orderType: 'bulk' | 'sample';
  itemsTotal: number;
}

export async function sendOrderRequestReceivedEmail(params: OrderReceivedEmailParams) {
  const portalUrl = `${EMAIL_CONFIG.APP_URL}/portal/orders/${encodeURIComponent(params.orderNumber)}`;
  const orderTypeLabel = params.orderType === 'sample' ? 'Sample Order' : 'Bulk Order';

  const contentHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#1D1D1F;">
      Hello ${params.customerName || 'there'},
    </p>
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#1D1D1F;">
      We have received your order request <strong>#${params.orderNumber}</strong>. Production does not start yet—our factory team is checking fabric and colorway availability first.
    </p>
    <div style="background-color:#F0F2F5;border-radius:8px;padding:16px;margin:20px 0;">
      <p style="margin:0 0 8px 0;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#6E6E73;font-weight:600;">
        Status: Pending Material Check
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;color:#1D1D1F;">
        <tr><td style="padding:4px 0;color:#6E6E73;">Design</td><td style="padding:4px 0;text-align:right;font-weight:600;">${params.designTitle} (${params.designSku})</td></tr>
        <tr><td style="padding:4px 0;color:#6E6E73;">Order Type</td><td style="padding:4px 0;text-align:right;">${orderTypeLabel}</td></tr>
        <tr><td style="padding:4px 0;color:#6E6E73;">Colorway</td><td style="padding:4px 0;text-align:right;">${params.colorwayName}</td></tr>
        <tr><td style="padding:4px 0;color:#6E6E73;">Fabric</td><td style="padding:4px 0;text-align:right;">${params.fabricName}</td></tr>
        <tr><td style="padding:4px 0;color:#6E6E73;">Quantity</td><td style="padding:4px 0;text-align:right;">${params.quantity} pieces</td></tr>
        <tr><td style="padding:4px 0;color:#6E6E73;">Items Subtotal</td><td style="padding:4px 0;text-align:right;font-weight:600;">$${params.itemsTotal.toFixed(2)} USD</td></tr>
      </table>
    </div>
    <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#6E6E73;">
      You will receive an Order Confirmed email once materials are verified. Shipping is quoted upon confirmation.
    </p>
    <p style="margin:24px 0 0 0;font-size:14px;color:#1D1D1F;">
      The HR Sports Team
    </p>
  `;

  const html = renderEmailLayout({
    title: `Order Request Received - #${params.orderNumber}`,
    previewText: `Status: Pending Material Check for #${params.orderNumber}`,
    contentHtml,
    isNoReply: true,
    portalLink: {
      url: portalUrl,
      label: 'View order',
    },
  });

  return sendPlatformEmail({
    emailType: 'order_request_received',
    sender: EMAIL_SENDERS.ORDER,
    to: params.to,
    subject: `Order Request Received - #${params.orderNumber} | HR Sports`,
    html,
    relatedId: params.orderNumber,
    idempotencyKey: `order_received_${params.orderNumber}`,
  });
}
