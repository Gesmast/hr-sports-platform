import { NextRequest, NextResponse } from 'next/server';
import { uploadBufferToR2, R2_INQUIRIES_BUCKET } from '@/lib/r2';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const jobNo = String(formData.get('jobNo') || 'general').replace(/[^a-zA-Z0-9_-]/g, '');

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file attached.' }, { status: 400 });
    }

    const mimeType = file.type || 'application/octet-stream';
    const fileName = file.name || 'payment-proof.jpg';
    const fileSize = file.size;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
    if (!allowedTypes.includes(mimeType) && !fileName.match(/\.(jpg|jpeg|png|webp|gif|pdf)$/i)) {
      return NextResponse.json(
        { success: false, error: 'Please attach an image (JPG, PNG, WebP) or PDF receipt.' },
        { status: 400 }
      );
    }

    if (fileSize > 10 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: 'Receipt file exceeds the 10MB limit.' },
        { status: 400 }
      );
    }

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageKey = `accounts/payment-proofs/JOB-${jobNo.padStart(5, '0')}/${Date.now()}_${safeName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const uploadRes = await uploadBufferToR2(storageKey, buffer, mimeType, R2_INQUIRIES_BUCKET);

    if (!uploadRes.success || !uploadRes.url) {
      return NextResponse.json(
        { success: false, error: uploadRes.error || 'Failed to upload payment proof.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      key: storageKey,
      url: uploadRes.url,
      fileName,
      mimeType,
      fileSize,
    });
  } catch (err: any) {
    console.error('[Payment Proof Upload Error]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Unexpected upload error.' },
      { status: 500 }
    );
  }
}
