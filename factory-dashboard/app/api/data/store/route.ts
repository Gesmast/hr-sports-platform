import { NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';

export async function GET() {
  try {
    const sb = getAdminClient();
    const { data, error } = await sb
      .from('store_records')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) {
      return NextResponse.json({ success: false, records: [], error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true, records: data || [] });
  } catch (err: any) {
    return NextResponse.json({ success: false, records: [], error: err?.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { job_no, material, required_qty = 0, available_qty = 0, required_by_date, remarks, userId } = body;

    if (!material?.trim()) {
      return NextResponse.json({ success: false, error: 'Material name is required.' }, { status: 400 });
    }

    const reqQty = Number(required_qty) || 0;
    const availQty = Number(available_qty) || 0;
    const autoStatus = availQty < reqQty ? 'Shortage' : 'Pending';

    const sb = getAdminClient();
    const { data, error } = await sb
      .from('store_records')
      .insert({
        job_no: job_no ? Number(job_no) : null,
        material: material.trim(),
        required_qty: reqQty,
        available_qty: availQty,
        requisition_status: body.requisition_status || autoStatus,
        required_by_date: required_by_date || null,
        remarks: remarks?.trim() || null,
        updated_by: userId || null,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true, record: data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, required_qty, available_qty, requisition_status, required_by_date, issued_qty, remarks, userId } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Record id is required.' }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const updateData: Record<string, any> = {
      updated_by: userId || null,
      updated_at: nowIso,
    };
    if (required_qty !== undefined) updateData.required_qty = Number(required_qty) || 0;
    if (available_qty !== undefined) updateData.available_qty = Number(available_qty) || 0;
    if (requisition_status !== undefined) {
      updateData.requisition_status = requisition_status;
      if (requisition_status === 'Issued') {
        updateData.issued_at = nowIso;
        updateData.issued_by = userId || null;
        if (issued_qty !== undefined) updateData.issued_qty = Number(issued_qty) || 0;
      }
    }
    if (required_by_date !== undefined) updateData.required_by_date = required_by_date || null;
    if (remarks !== undefined) updateData.remarks = remarks || null;

    const sb = getAdminClient();
    const { data, error } = await sb
      .from('store_records')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true, record: data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
