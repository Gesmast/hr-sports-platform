import { NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';

async function logDesignActivity(
  sb: any,
  params: {
    entityId: string;
    jobId?: string | null;
    jobNo?: number | null;
    userId?: string | null;
    byUser?: string | null;
    role?: string | null;
    field: string;
    message: string;
  }
) {
  try {
    await sb.from('activity_log').insert({
      entity_type: 'design_request',
      entity_id: params.entityId,
      job_id: params.jobId || null,
      job_no: params.jobNo || null,
      user_id: params.userId || null,
      field: params.field,
      message: params.message,
      by_user: params.byUser || 'Designer',
      role: params.role || 'usman',
    });
  } catch (e) {
    console.warn('Non-fatal activity_log insert error:', e);
  }
}

function buildStagesForProcess(processType: string): Record<string, any> {
  const proc = (processType || 'Sublimation').toLowerCase();
  const isCutSew = proc.includes('cut');
  const isOnlyPrint = proc === 'only print';
  const isOnlyPrintTransfer = proc.includes('only print') && proc.includes('transfer');

  const stage = (notReq: boolean) => ({ status: notReq ? 'Not Required' : 'Pending' });

  return {
    cutting: stage(false),
    printing: stage(isCutSew),
    heatTransfer: stage(isCutSew || isOnlyPrint),
    stitching: stage(isOnlyPrint || isOnlyPrintTransfer),
    quality: stage(isOnlyPrint || isOnlyPrintTransfer),
    clipping: stage(isOnlyPrint || isOnlyPrintTransfer),
    press: stage(isOnlyPrint || isOnlyPrintTransfer),
    finishing: stage(isOnlyPrint || isOnlyPrintTransfer),
    packing: stage(isOnlyPrint || isOnlyPrintTransfer),
    dispatch: stage(false),
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const role = (searchParams.get('role') || '').toLowerCase();
    const userId = searchParams.get('userId') || '';
    const fromDate = searchParams.get('from') || '';
    const toDate = searchParams.get('to') || '';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(10, parseInt(searchParams.get('pageSize') || '50', 10) || 50));
    const actPage = Math.max(1, parseInt(searchParams.get('actPage') || '1', 10) || 1);
    const actPageSize = Math.min(100, Math.max(10, parseInt(searchParams.get('actPageSize') || '25', 10) || 25));

    const sb = getAdminClient();
    const reqFromIdx = (page - 1) * pageSize;
    const reqToIdx = reqFromIdx + pageSize - 1;

    let query = sb
      .from('design_requests')
      .select('*', { count: 'exact' })
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .range(reqFromIdx, reqToIdx);

    // Strict per-designer isolation: Designers see ONLY requests they created or are assigned to
    // Owner & Operations Coordinator (hamza) see ALL designers' requests
    if (role === 'usman' && userId) {
      query = query.or(`created_by.eq.${userId},designer_id.eq.${userId}`);
    }
    if (fromDate) {
      query = query.gte('created_at', `${fromDate}T00:00:00.000Z`);
    }
    if (toDate) {
      query = query.lte('created_at', `${toDate}T23:59:59.999Z`);
    }

    const { data, count: totalRequests, error } = await query;
    if (error) {
      console.error('Error loading design_requests:', error);
      return NextResponse.json({ success: false, requests: [], activities: [], error: error.message }, { status: 500 });
    }

    // Server-side paginated activity_log entries for monthly performance / history tracking
    const actFromIdx = (actPage - 1) * actPageSize;
    const actToIdx = actFromIdx + actPageSize - 1;

    let actQuery = sb
      .from('activity_log')
      .select('id, entity_type, entity_id, job_no, user_id, field, message, by_user, role, client_date, client_time, created_at', { count: 'exact' })
      .eq('entity_type', 'design_request')
      .order('created_at', { ascending: false })
      .range(actFromIdx, actToIdx);

    if (role === 'usman' && userId) {
      actQuery = actQuery.eq('user_id', userId);
    }
    if (fromDate) {
      actQuery = actQuery.gte('created_at', `${fromDate}T00:00:00.000Z`);
    }
    if (toDate) {
      actQuery = actQuery.lte('created_at', `${toDate}T23:59:59.999Z`);
    }

    const { data: activities, count: totalActivities } = await actQuery;

    return NextResponse.json({
      success: true,
      requests: data || [],
      totalRequests: totalRequests || 0,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil((totalRequests || 0) / pageSize)),
      activities: activities || [],
      totalActivities: totalActivities || 0,
      actPage,
      actPageSize,
      totalActPages: Math.max(1, Math.ceil((totalActivities || 0) / actPageSize)),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, requests: [], error: err?.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      client_party,
      club_name,
      contact,
      designer_id,
      designer_name,
      created_by,
      items = [],
      requirement,
    } = body;

    if (!client_party?.trim() || !club_name?.trim()) {
      return NextResponse.json(
        { success: false, error: 'Client/Party and Club Name are required.' },
        { status: 400 }
      );
    }

    const sb = getAdminClient();

    // Generate next request_no (e.g. DR-2026-0001)
    const { count } = await sb
      .from('design_requests')
      .select('*', { count: 'exact', head: true });
    const year = new Date().getFullYear();
    const seq = String((count || 0) + 1).padStart(4, '0');
    const requestNo = `DR-${year}-${seq}`;

    const cleanItems = Array.isArray(items) && items.length > 0
      ? items
      : [{ product: 'Custom Kit', process: 'Sublimation', qty: 0 }];

    const productSummary = cleanItems
      .map((it: any) => `${it.product} (${it.process || 'Sublimation'})`)
      .join(', ');

    const { data, error } = await sb
      .from('design_requests')
      .insert({
        request_no: requestNo,
        client_party: client_party.trim(),
        club_name: club_name.trim(),
        contact: contact?.trim() || null,
        requirement: requirement?.trim() || productSummary,
        product: productSummary,
        designer_id: designer_id || null,
        designer_name: designer_name || 'Designer',
        created_by: created_by || designer_id || null,
        updated_by: created_by || designer_id || null,
        design_status: 'Pending',
        revision_no: 0,
        items: cleanItems,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    await logDesignActivity(sb, {
      entityId: data.id,
      userId: created_by || designer_id,
      byUser: designer_name,
      role: 'usman',
      field: 'created',
      message: `Created Design Request ${requestNo} for ${client_party.trim()} (${club_name.trim()})`,
    });

    return NextResponse.json({ success: true, request: data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, action, userId, userName } = body;

    if (!id || !action) {
      return NextResponse.json({ success: false, error: 'Missing id or action.' }, { status: 400 });
    }

    const sb = getAdminClient();
    const nowIso = new Date().toISOString();

    if (action === 'save_design') {
      const { design_status, revision_no, hold_reason, hold_note } = body;
      const updatePayload: Record<string, any> = {
        design_status,
        revision_no: Number(revision_no) || 0,
        updated_by: userId || null,
        updated_at: nowIso,
      };
      if (design_status === 'Approved') {
        updatePayload.design_completed_at = nowIso;
      }
      if (design_status === 'Hold') {
        updatePayload.hold_reason = hold_reason || 'Client';
        updatePayload.hold_note = hold_note || null;
        updatePayload.hold_by = userId || null;
        updatePayload.hold_at = nowIso;
      }

      const { data, error } = await sb
        .from('design_requests')
        .update(updatePayload)
        .eq('id', id)
        .select()
        .single();

      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

      await logDesignActivity(sb, {
        entityId: id,
        userId,
        byUser: userName,
        field: 'design_status',
        message: `Updated ${data.request_no} (${data.client_party}) status to ${design_status} (Rev #${Number(revision_no) || 0})`,
      });

      return NextResponse.json({ success: true, request: data });
    }

    if (action === 'save_qty') {
      const { items, delivery_date } = body;
      const totalQty = (items || []).reduce((sum: number, it: any) => sum + (Number(it.qty) || 0), 0);

      const { data, error } = await sb
        .from('design_requests')
        .update({
          items,
          order_qty: totalQty,
          delivery_date: delivery_date || null,
          updated_by: userId || null,
          updated_at: nowIso,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

      await logDesignActivity(sb, {
        entityId: id,
        userId,
        byUser: userName,
        field: 'order_qty',
        message: `Confirmed ${totalQty} pcs for ${data.request_no} (${data.client_party})${delivery_date ? ` • Delivery ${delivery_date}` : ''}`,
      });

      return NextResponse.json({ success: true, request: data });
    }

    if (action === 'request_close') {
      const { close_reason, close_note } = body;
      const { data, error } = await sb
        .from('design_requests')
        .update({
          close_status: 'pending',
          close_reason: close_reason || 'No Reply',
          close_note: close_note || null,
          close_by: userId || null,
          close_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

      // Alert Owner for Close Request approval
      await sb.from('notifications').insert({
        target_role: 'owner',
        event_type: 'close_request',
        title: `Close Request: ${data.request_no} (${data.client_party})`,
        message: `${userName || 'Designer'} requested to close ${data.request_no} — Reason: ${close_reason || 'Other'}${close_note ? ` (${close_note})` : ''}`,
        request_no: data.request_no,
        is_urgent: false,
        created_at: nowIso,
      });

      return NextResponse.json({ success: true, request: data });
    }

    if (action === 'withdraw_close') {
      const { data, error } = await sb
        .from('design_requests')
        .update({
          close_status: null,
          close_reason: null,
          close_note: null,
          updated_at: nowIso,
        })
        .eq('id', id)
        .select()
        .single();
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

      await logDesignActivity(sb, {
        entityId: id,
        userId,
        byUser: userName,
        field: 'close_withdrawn',
        message: `Withdrew close request on ${data.request_no} (${data.client_party})`,
      });

      return NextResponse.json({ success: true, request: data });
    }

    if (action === 'approve_close' || action === 'reject_close') {
      const approved = action === 'approve_close';
      const { data, error } = await sb
        .from('design_requests')
        .update({
          close_status: approved ? 'approved' : 'rejected',
          design_status: approved ? 'Rejected' : 'In Progress',
          updated_by: userId || null,
          updated_at: nowIso,
        })
        .eq('id', id)
        .select()
        .single();
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });

      await logDesignActivity(sb, {
        entityId: id,
        userId,
        byUser: userName,
        role: 'owner',
        field: 'close_decision',
        message: `Owner ${approved ? 'approved' : 'rejected'} close request on ${data.request_no} (${data.client_party})`,
      });

      return NextResponse.json({ success: true, request: data });
    }

    if (action === 'allot_job') {
      const { data: dr, error: drErr } = await sb
        .from('design_requests')
        .select('*')
        .eq('id', id)
        .single();

      if (drErr || !dr) {
        return NextResponse.json({ success: false, error: 'Design request not found.' }, { status: 404 });
      }

      // Compute next job_no
      const { data: maxJobRow } = await sb
        .from('jobs')
        .select('job_no')
        .order('job_no', { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextJobNo = (Number(maxJobRow?.job_no) || 10200) + 1;
      const deliveryDate =
        body.delivery_date ||
        dr.delivery_date ||
        new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10);

      const { data: createdJob, error: jobErr } = await sb
        .from('jobs')
        .insert({
          job_no: nextJobNo,
          design_request_id: dr.id,
          party: dr.client_party,
          client: dr.club_name || dr.contact || 'Design Desk Order',
          order_date: new Date().toISOString().slice(0, 10),
          delivery_date: deliveryDate,
          quotation_status: 'Quotation Pending',
          priority: 'Normal',
          billing_status: 'Bill Pending',
          created_by: userId || dr.designer_id || dr.created_by || null,
          updated_by: userId || dr.designer_id || dr.created_by || null,
        })
        .select()
        .single();

      if (jobErr || !createdJob) {
        return NextResponse.json({ success: false, error: jobErr?.message || 'Failed to allot job.' }, { status: 500 });
      }

      const drItems = Array.isArray(dr.items) && dr.items.length > 0
        ? dr.items
        : [{ product: dr.product || 'Custom Garment', process: 'Sublimation', qty: dr.order_qty || 1 }];

      const lineRows = drItems.map((it: any) => ({
        job_id: createdJob.id,
        job_no: nextJobNo,
        product: it.product || 'Custom Garment',
        design: dr.club_name || dr.request_no,
        qty: Number(it.qty) || Number(dr.order_qty) || 1,
        process_type: it.process || 'Sublimation',
        stages: buildStagesForProcess(it.process || 'Sublimation'),
      }));

      await sb.from('job_line_items').insert(lineRows);

      const { data: updatedDr } = await sb
        .from('design_requests')
        .update({
          design_status: 'Converted',
          delivery_date: deliveryDate,
          job_id: createdJob.id,
          job_no: nextJobNo,
          updated_by: userId || null,
          updated_at: nowIso,
        })
        .eq('id', id)
        .select()
        .single();

      // Notify Coordinator & Owner
      await sb.from('notifications').insert([
        {
          target_role: 'hamza',
          event_type: 'job_allotted',
          title: `New Job #${nextJobNo} Allotted (${dr.client_party})`,
          message: `${userName || dr.designer_name} converted ${dr.request_no} into Job #${nextJobNo} (${dr.order_qty || 0} pcs). Ready for stage target planning.`,
          job_no: nextJobNo,
          job_id: createdJob.id,
          is_urgent: false,
          created_at: nowIso,
        },
        {
          target_role: 'owner',
          event_type: 'job_allotted',
          title: `Job #${nextJobNo} Created from ${dr.request_no}`,
          message: `${dr.client_party} (${dr.club_name || 'Club'}) — ${dr.order_qty || 0} pcs allotted by ${userName || dr.designer_name}.`,
          job_no: nextJobNo,
          job_id: createdJob.id,
          is_urgent: false,
          created_at: nowIso,
        },
      ]);

      await logDesignActivity(sb, {
        entityId: id,
        jobId: createdJob.id,
        jobNo: nextJobNo,
        userId,
        byUser: userName || dr.designer_name,
        field: 'job_allotted',
        message: `Converted ${dr.request_no} (${dr.client_party}) into Job #${nextJobNo} (${dr.order_qty || 0} pcs)`,
      });

      return NextResponse.json({ success: true, jobNo: nextJobNo, request: updatedDr });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
