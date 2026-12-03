import { NextRequest, NextResponse } from 'next/server';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const s3Client = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT || '',
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
  },
});

const R2_BUCKET = process.env.R2_BUCKET_NAME || 'hr-sports-inquiries';

const ALLOWED_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

// Simple in-memory rate limiter per IP
const uploadHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = uploadHits.get(ip);
  if (!entry || now > entry.resetAt) {
    uploadHits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    if (!checkRateLimit(ip)) {
      return NextResponse.json({ error: 'Too many upload requests. Please wait a minute.' }, { status: 429 });
    }

    const body = await req.json();
    const fileName = String(body.fileName || '').trim();
    const fileType = String(body.fileType || '').trim();
    const fileSize = Number(body.fileSize || 0);
    const turnstileToken = body.turnstileToken ? String(body.turnstileToken) : undefined;

    if (process.env.TURNSTILE_SECRET_KEY) {
      if (!turnstileToken) {
        return NextResponse.json({ error: 'Security check required' }, { status: 400 });
      }
      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          secret: process.env.TURNSTILE_SECRET_KEY,
          response: turnstileToken,
        }),
      });
      const verifyJson = await verifyRes.json();
      if (!verifyJson.success) {
        return NextResponse.json({ error: 'Security verification failed' }, { status: 403 });
      }
    }

    if (!fileName || !ALLOWED_TYPES.has(fileType)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Allowed: PNG, JPG, WebP, SVG, PDF, CSV, XLSX.' },
        { status: 400 }
      );
    }

    if (fileSize <= 0 || fileSize > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'File must be 5 MB or smaller.' }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const ownerScope = user?.id || `guest_${ip.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `drafts/${ownerScope}/${Date.now()}_${safeName}`;

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
      ContentType: fileType,
    });

    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });
    const fileUrl = `/api/storage/r2?key=${encodeURIComponent(key)}`;

    return NextResponse.json({ uploadUrl, key, fileUrl });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to prepare upload';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
