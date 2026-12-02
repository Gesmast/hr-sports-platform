import { EMAIL_CONFIG } from './config';

export interface EmailLayoutOptions {
  title: string;
  previewText?: string;
  contentHtml: string;
  isNoReply?: boolean;
  portalLink?: {
    url: string;
    label: string;
  };
  unsubscribeUrl?: string;
  isSupport?: boolean;
}

/**
 * Shared HTML Email Layout with clean, responsive, human-friendly styling
 * Matches the actual website colors and includes the official HR Sports logo.
 */
export function renderEmailLayout(options: EmailLayoutOptions): string {
  const {
    title,
    previewText,
    contentHtml,
    isNoReply = true,
    portalLink,
    unsubscribeUrl,
    isSupport = false,
  } = options;

  const appUrl = EMAIL_CONFIG.APP_URL;
  const logoUrl = EMAIL_CONFIG.LOGO_URL;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light only">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0; padding:0; background-color:#FFFFFF; font-family:Helvetica, Arial, sans-serif; color:#1C1E21;">

  ${previewText ? `<div style="display:none; max-height:0; overflow:hidden; opacity:0; font-size:1px; line-height:1px; color:#FFFFFF;">${escapeHtml(previewText)}</div>` : ''}

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF;">
    <tr>
      <td align="center" style="padding:32px 16px;">

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;">

          <!-- Official HR Sports Logo -->
          <tr>
            <td align="left" style="padding:0 0 28px 0;">
              <a href="${appUrl}" target="_blank" style="text-decoration:none;">
                <img src="${logoUrl}" alt="HR Sports" width="110" style="display:block; border:0; height:auto;" />
              </a>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:0; font-size:14px; line-height:1.55; color:#1C1E21;">
              ${contentHtml}
            </td>
          </tr>

          ${portalLink ? `
          <tr>
            <td align="left" style="padding:24px 0 8px 0;">
              <a href="${portalLink.url}" target="_blank" style="display:inline-block; background-color:#1E40AF; color:#FFFFFF; font-size:14px; font-weight:700; padding:12px 24px; text-decoration:none; border-radius:8px;">
                ${escapeHtml(portalLink.label)} &rarr;
              </a>
            </td>
          </tr>
          ` : ''}

          <!-- Spacer before Footer -->
          <tr>
            <td style="padding:28px 0 0 0; border-bottom:1px solid #E5E7EB;"></td>
          </tr>

          <!-- Minimal Footer -->
          <tr>
            <td align="center" style="padding:20px 0 8px 0; font-size:12px; line-height:1.6; color:#8A8D91;">
              ${isNoReply
                ? `This is an automated message. To reply or track progress, open your <a href="${EMAIL_CONFIG.CLIENT_PORTAL_URL}" style="color:#1E40AF; text-decoration:underline;">Client Portal</a>.`
                : isSupport
                ? `Need help? You can reply directly to this email or contact <a href="mailto:support@thehrsports.com" style="color:#1E40AF; text-decoration:underline;">support@thehrsports.com</a>.`
                : ''}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:0 0 8px 0; font-size:12px; line-height:1.6; color:#8A8D91;">
              HR Sports, Green Building, Block B New Chauburji Park,<br />
              Multan Road, Lahore, Pakistan
            </td>
          </tr>
          ${unsubscribeUrl ? `
          <tr>
            <td align="center" style="font-size:12px; line-height:1.6; color:#8A8D91;">
              <a href="${unsubscribeUrl}" style="color:#8A8D91; text-decoration:underline;">Unsubscribe</a>
            </td>
          </tr>
          ` : ''}

        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Helper to strip HTML tags for plain text email versions
 */
export function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/gi, '\n\n$1\n' + '='.repeat(30) + '\n')
    .replace(/<p[^>]*>(.*?)<\/p>/gi, '\n$1\n')
    .replace(/<br\s*[\/]?>/gi, '\n')
    .replace(/<li[^>]*>(.*?)<\/li>/gi, '  • $1\n')
    .replace(/<a[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, '$2 ($1)')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n\s+\n/g, '\n\n')
    .trim();
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
