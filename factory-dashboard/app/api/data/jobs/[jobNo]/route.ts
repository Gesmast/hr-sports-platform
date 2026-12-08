import { NextResponse } from 'next/server';
import { getRealJobByNo } from '@/lib/supabase/data';
import { emailNotifications } from '@/lib/email/resend';
import { createClient } from '@supabase/supabase-js';

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://pkbyeviilqdzlcvwndnd.supabase.co';
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    '';

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ jobNo: string }> }
) {
  try {
    const { jobNo } = await params;
    const num = parseInt(jobNo, 10);
    if (isNaN(num)) {
      return NextResponse.json({ success: false, message: 'Invalid job number' }, { status: 400 });
    }

    const job = await getRealJobByNo(num);
    if (!job) {
      return NextResponse.json({ success: false, message: `Job #${num} not found` }, { status: 404 });
    }

    return NextResponse.json({ success: true, job });
  } catch (err: any) {
    console.error('Error fetching job by jobNo:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ jobNo: string }> }
) {
  try {
    const { jobNo } = await params;
    const num = parseInt(jobNo, 10);
    if (isNaN(num)) {
      return NextResponse.json({ success: false, message: 'Invalid job number' }, { status: 400 });
    }

    const body = await request.json();
    const {
      priority,
      deliveryDate,
      action,
      stageKey,
      targetStatus,
      lineItemId,
      updatedBy,
      reason,
      targetQty,
      targetDate,
      targetTiming,
    } = body;
    const sb = getAdminClient();

    // 0. Coordinator: Set Daily Stage Target (qty, date, timing)
    if (action === 'set_stage_target') {
      if (!stageKey) {
        return NextResponse.json({ success: false, message: 'stageKey is required' }, { status: 400 });
      }
      const { data: jobRow } = await sb
        .from('jobs')
        .select('id')
        .eq('job_no', num)
        .single();
      if (!jobRow) {
        return NextResponse.json({ success: false, message: 'Job not found' }, { status: 404 });
      }

      let itemQuery = sb.from('job_line_items').select('*').eq('job_id', jobRow.id);
      if (lineItemId) itemQuery = itemQuery.eq('id', lineItemId);
      const { data: items } = await itemQuery;
      if (!items || items.length === 0) {
        return NextResponse.json({ success: false, message: 'No line items found' }, { status: 404 });
      }

      const nowIso = new Date().toISOString();
      for (const item of items) {
        const stages = item.stages || {};
        const curr = stages[stageKey] || {};
        stages[stageKey] = {
          ...curr,
          targetQty: targetQty !== undefined ? Number(targetQty) : curr.targetQty,
          targetDate: targetDate || curr.targetDate,
          targetTiming: targetTiming || curr.targetTiming,
          targetAssignedAt: nowIso,
          targetAssignedBy: updatedBy || 'Operations Coordinator',
        };
        await sb
          .from('job_line_items')
          .update({ stages, updated_at: nowIso })
          .eq('id', item.id);
      }

      return NextResponse.json({ success: true });
    }

    // 0b. Coordinator: Escalate Bottleneck / Delay to Production In-Charge (Mubasher)
    if (action === 'escalate_to_production') {
      await sb.from('notifications').insert({
        target_role: 'mubasher',
        event_type: 'coordinator_escalation',
        request_no: String(num),
        title: `Floor Escalation: Job #${num}`,
        message: reason || `Operations Coordinator flagged Job #${num} for priority floor attention / line rebalancing.`,
        link: `/jobs/${num}`,
        is_urgent: true,
        is_read: false,
      });
      return NextResponse.json({ success: true });
    }

    // 1. Revert or patch stage status
    if (action === 'revert_stage' || action === 'patch_stage') {
      if (!lineItemId || !stageKey) {
        return NextResponse.json({ success: false, message: 'lineItemId and stageKey are required' }, { status: 400 });
      }

      // Fetch the line item
      const { data: lineItem, error: fetchErr } = await sb
        .from('job_line_items')
        .select('*')
        .eq('id', lineItemId)
        .single();

      if (fetchErr || !lineItem) {
        return NextResponse.json({ success: false, message: 'Line item not found' }, { status: 404 });
      }

      const stages = lineItem.stages || {};
      const currentStageData = stages[stageKey] || {};
      const newStatus = targetStatus || 'In Process';

      const nowStamp = new Date().toISOString();
      stages[stageKey] = {
        ...currentStageData,
        status: newStatus,
        ...(body.completedQty !== undefined ? { completedQty: Number(body.completedQty) } : {}),
        ...(body.checkedQty !== undefined ? { checkedQty: Number(body.checkedQty) } : {}),
        ...(body.passedQty !== undefined ? { passedQty: Number(body.passedQty) } : {}),
        ...(body.rejectedQty !== undefined ? { rejectedQty: Number(body.rejectedQty) } : {}),
        ...(body.reworkQty !== undefined ? { reworkQty: Number(body.reworkQty) } : {}),
        ...(body.defectCategory !== undefined ? { defectCategory: body.defectCategory } : {}),
        ...(body.sourceDepartment !== undefined ? { sourceDepartment: body.sourceDepartment } : {}),
        ...(body.trackingCarrier !== undefined ? { trackingCarrier: body.trackingCarrier } : {}),
        ...(body.trackingNumber !== undefined ? { trackingNumber: body.trackingNumber } : {}),
        ...(body.responsiblePerson ? { responsiblePerson: body.responsiblePerson } : {}),
        ...(body.delayReason !== undefined ? { delayReason: body.delayReason } : {}),
        ...(body.handoverTo ? { handoverTo: body.handoverTo } : {}),
        remarks:
          action === 'revert_stage' && reason
            ? `[Owner Revert]: ${reason}`
            : body.remarks !== undefined
            ? body.remarks
            : currentStageData.remarks,
        workStartAt: currentStageData.workStartAt || (newStatus === 'In Process' ? nowStamp : null),
        workCompleteAt: newStatus === 'Complete' ? (currentStageData.workCompleteAt || nowStamp) : null,
      };

      // If Stitching completes, immediately notify Quality Control (Ashfaq) that batch is ready for inspection
      if (stageKey === 'stitching' && newStatus === 'Complete') {
        try {
          await sb.from('notifications').insert({
            target_role: 'ashfaq',
            event_type: 'qc_ready_alert',
            job_no: num,
            job_id: lineItem.job_id,
            stage: 'quality',
            title: `Ready for QC Inspection: Job #${num}`,
            message: `Stitching completed for Job #${num} (${lineItem.product || 'Apparel'}, ${lineItem.qty} pcs). Ready for AQL 1.0 quality check.`,
            is_urgent: false,
            created_at: nowStamp,
          });
        } catch {}
      }

      // If QC logged rejected pieces, notify Owner & Coordinator immediately
      if (stageKey === 'quality' && Number(body.rejectedQty) > 0) {
        const noteSuffix = body.remarks ? ` — Notes: ${body.remarks}` : '';
        try {
          await sb.from('notifications').insert([
            {
              target_role: 'owner',
              event_type: 'qc_reject_alert',
              job_no: num,
              job_id: lineItem.job_id,
              stage: 'quality',
              title: `QC Reject Alert: Job #${num} (${body.rejectedQty} pcs)`,
              message: `${body.rejectedQty} pcs rejected in QC (${body.defectCategory || 'Defect'}, Source: ${body.sourceDepartment || 'Floor'})${noteSuffix}. Decision needed: Rework or Write Off.`,
              is_urgent: true,
              created_at: nowStamp,
            },
            {
              target_role: 'hamza',
              event_type: 'qc_reject_alert',
              job_no: num,
              job_id: lineItem.job_id,
              stage: 'quality',
              title: `QC Reject Decision Needed: Job #${num}`,
              message: `${body.rejectedQty} pcs rejected in QC (${body.defectCategory || 'Defect'}, Source: ${body.sourceDepartment || 'Floor'})${noteSuffix}.`,
              is_urgent: true,
              created_at: nowStamp,
            },
          ]);
        } catch {}
      }

      const { data: updatedItem, error: updateErr } = await sb
        .from('job_line_items')
        .update({
          stages,
          updated_at: new Date().toISOString(),
        })
        .eq('id', lineItemId)
        .select()
        .single();

      if (updateErr) throw updateErr;

      // Automatically sync internal 10-stage floor progress to Customer Client Portal Order Tracking (5 clean milestones)
      try {
        const { data: linkedJob } = await sb
          .from('jobs')
          .select('order_id')
          .eq('job_no', num)
          .maybeSingle();

        if (linkedJob?.order_id) {
          const orderId = linkedJob.order_id;
          let portalOrderStatus: string | null = null;
          let portalMilestone: string | null = null;

          if (['cutting', 'printing', 'heatTransfer', 'stitching'].includes(stageKey)) {
            portalOrderStatus = 'in_production';
            portalMilestone = 'production';
          } else if (stageKey === 'quality') {
            portalOrderStatus = 'quality_check';
            portalMilestone = 'quality_check';
          } else if (stageKey === 'packing') {
            portalOrderStatus = 'packing';
            portalMilestone = 'packing';
          } else if (stageKey === 'dispatch' && newStatus === 'Complete') {
            portalOrderStatus = 'shipped';
            portalMilestone = 'shipped';
          }

          if (portalOrderStatus) {
            await sb
              .from('orders')
              .update({
                order_status: portalOrderStatus,
                updated_at: nowStamp,
              })
              .eq('id', orderId);
          }

          if (portalMilestone) {
            await sb.from('order_events').insert({
              order_id: orderId,
              event_type: 'stage_sync',
              title:
                stageKey === 'dispatch' && newStatus === 'Complete'
                  ? `Order Shipped${body.trackingCarrier ? ` via ${body.trackingCarrier}` : ''}${body.trackingNumber ? ` (${body.trackingNumber})` : ''}`
                  : `Production Update: ${portalMilestone.replace(/_/g, ' ')}`,
              description:
                stageKey === 'dispatch' && newStatus === 'Complete'
                  ? `Your order has left our facility.${body.trackingNumber ? ` Tracking #: ${body.trackingNumber}` : ''}`
                  : `Your order is currently in ${portalMilestone.replace(/_/g, ' ')}.`,
              created_at: nowStamp,
            });
          }
        }
      } catch {}

      // If stage is updated, send customer progress notification (respecting owner toggles)
      if (newStatus === 'In Process' || newStatus === 'Complete') {
        try {
          const { data: jobWithClient } = await sb
            .from('jobs')
            .select('job_no, party, user:profiles!jobs_user_id_fkey(full_name, email)')
            .eq('job_no', num)
            .maybeSingle();

          const clientEmail = (jobWithClient?.user as any)?.email;
          const clientName = (jobWithClient?.user as any)?.full_name || jobWithClient?.party || 'Customer';

          if (clientEmail) {
            emailNotifications.sendOrderStageUpdate({
              to: clientEmail,
              clientName,
              jobNo: num,
              partyName: jobWithClient?.party || 'Customer',
              product: lineItem.product || 'Custom Apparel Run',
              quantity: Number(lineItem.qty) || 0,
              stageKey,
              trackingCarrier: body.trackingCarrier || body.carrier,
              trackingNumber: body.trackingNumber || body.tracking,
            }).catch((err) => console.error('Stage email dispatch error:', err));
          }
        } catch (err) {
          console.error('Failed to resolve job client for stage update email:', err);
        }
      }

      // Insert in-dashboard notifications for floor coordinator & production leads (NO price leaks)
      try {
        await sb.from('notifications').insert([
          {
            target_role: 'mubasher',
            event_type: 'order_stage_update',
            job_no: num,
            title: `Job #${num}: ${stageKey.toUpperCase()}`,
            message: `Station [${stageKey}] changed to [${newStatus}] for Job #${num} (${lineItem.product || 'Apparel'}, ${lineItem.qty} pcs).`,
            is_urgent: false,
          },
          {
            target_role: 'hamza',
            event_type: 'order_stage_update',
            job_no: num,
            title: `Job #${num}: ${stageKey.toUpperCase()}`,
            message: `Station [${stageKey}] changed to [${newStatus}] for Job #${num} (${lineItem.product || 'Apparel'}, ${lineItem.qty} pcs).`,
            is_urgent: false,
          },
          {
            target_role: 'owner',
            event_type: 'order_stage_update',
            job_no: num,
            title: `Job #${num}: ${stageKey.toUpperCase()}`,
            message: `Station [${stageKey}] changed to [${newStatus}] for Job #${num} (${lineItem.product || 'Apparel'}, ${lineItem.qty} pcs).`,
            is_urgent: false,
          },
        ]);
      } catch {}

      // Log movement / audit
      try {
        await sb.from('activity_log').insert({
          job_id: lineItem.job_id,
          user_name: 'Muhammad Hafeez (Owner)',
          action: `Reverted stage [${stageKey}] to [${newStatus}] for Job #${num}`,
          role: 'owner',
        });
      } catch {}

      return NextResponse.json({ success: true, updatedItem });
    }

    // 2. Update job metadata (priority, delivery date, quotation & billing)
    const updateData: any = {};
    if (priority) updateData.priority = priority;
    if (deliveryDate) updateData.delivery_date = deliveryDate;
    if (body.quotation_no !== undefined) updateData.quotation_no = body.quotation_no;
    if (body.quotation_status !== undefined) {
      updateData.quotation_status = body.quotation_status;
      if (body.quotation_status === 'Quoted') updateData.quotation_at = new Date().toISOString();
      if (body.quotation_status === 'Approved') updateData.quotation_approval_at = new Date().toISOString();
    }
    if (body.invoice_no !== undefined) updateData.invoice_no = body.invoice_no;
    if (body.billing_status !== undefined) {
      updateData.billing_status = body.billing_status;
      if (body.billing_status === 'Billed') updateData.billing_at = new Date().toISOString();
    }

    if (Object.keys(updateData).length > 0) {
      updateData.updated_at = new Date().toISOString();
      const { data: updatedJob, error: jobErr } = await sb
        .from('jobs')
        .update(updateData)
        .eq('job_no', num)
        .select()
        .single();

      if (jobErr) throw jobErr;
      return NextResponse.json({ success: true, job: updatedJob });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Error updating job:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ jobNo: string }> }
) {
  try {
    const { jobNo } = await params;
    const num = parseInt(jobNo, 10);
    if (isNaN(num)) {
      return NextResponse.json({ success: false, message: 'Invalid job number' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const reason = searchParams.get('reason') || 'Deleted by Owner from Executive Dashboard';
    const sb = getAdminClient();

    // Soft delete the job
    const { data: deletedJob, error } = await sb
      .from('jobs')
      .update({
        deleted_at: new Date().toISOString(),
        delete_reason: reason,
      })
      .eq('job_no', num)
      .select()
      .single();

    if (error) throw error;

    // Log deletion
    try {
      await sb.from('activity_log').insert({
        action: `Job #${num} deleted by Owner. Reason: ${reason}`,
        user_name: 'Muhammad Hafeez (Owner)',
        role: 'owner',
      });
    } catch {}

    return NextResponse.json({
      success: true,
      message: `Job #${num} has been successfully deleted & archived.`,
      job: deletedJob,
    });
  } catch (err: any) {
    console.error('Error deleting job:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
