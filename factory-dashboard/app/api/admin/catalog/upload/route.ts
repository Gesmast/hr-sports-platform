import { NextRequest, NextResponse } from 'next/server';
import { R2_INQUIRIES_BUCKET, uploadBufferToR2 } from '@/lib/r2';

export const dynamic = 'force-dynamic';

const ALLOWED_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
]);

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const sku = String(formData.get('sku') || 'general')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '_');

    if (!file) {
      return NextResponse.json({ error: 'File is required' }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'Only PNG, JPG, WebP, or SVG images are allowed' },
        { status: 400 }
      );
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'Image must be 10 MB or smaller' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `catalog/${sku}/${Date.now()}_${safeName}`;

    const result = await uploadBufferToR2(key, buffer, file.type, R2_INQUIRIES_BUCKET);
    if (!result.success) {
      return NextResponse.json({ error: result.error || 'Upload failed' }, { status: 500 });
    }

    const publicBase = process.env.NEXT_PUBLIC_R2_PUBLIC_URL || '';
    const url = publicBase
      ? `${publicBase.replace(/\/$/, '')}/${key}`
      : `/api/storage/r2?key=${encodeURIComponent(key)}`;

    return NextResponse.json({ key, url });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to upload image';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
