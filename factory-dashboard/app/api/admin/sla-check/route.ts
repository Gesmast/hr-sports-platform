import { NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import { calculateInquiryTimers } from '@/lib/sla-engine';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const sb = getAdminClient();
    const { data: inquiries } = await sb
      .from('inquiries')
      .select('id, reference_id, garment_type, status, assigned_designer_id, created_at, assigned_at, first_response_at')
      .is('first_response_at', null)
      .not('status', 'in', '(completed,cancelled,quoted)');

    if (!inquiries || inquiries.length === 0) {
      return NextResponse.json({ checked: 0, alertsCreated: 0 });
    }

    const { data: existingAlerts } = await sb
      .from('notifications')
      .select('inquiry_id, event_type, target_role')
      .in('event_type', ['sla_coord_16h_overdue', 'sla_designer_8h_overdue', 'sla_master_24h_overdue']);

    const sentSet = new Set(
      (existingAlerts || []).map((a: any) => `${a.inquiry_id}:${a.event_type}:${a.target_role}`)
    );

    const toInsert: Array<Record<string, unknown>> = [];

    for (const inq of inquiries) {
      const timers = calculateInquiryTimers({
        createdAt: inq.created_at,
        assignedAt: inq.assigned_at,
        firstResponseAt: inq.first_response_at,
        isAssigned: Boolean(inq.assigned_designer_id),
      });

      const ref = inq.reference_id || inq.id.slice(0, 8);

      // 1. Coordinator 16-hour assignment SLA overdue
      if (
        timers.coordinator16h.isOverdue &&
        !sentSet.has(`${inq.id}:sla_coord_16h_overdue:hamza`)
      ) {
        toInsert.push({
          target_role: 'hamza',
          event_type: 'sla_coord_16h_overdue',
          inquiry_id: inq.id,
          request_no: inq.reference_id,
          title: `16h Assignment SLA Overdue: #${ref}`,
          message: `Inquiry #${ref} (${inq.garment_type || 'Custom Apparel'}) has waited over 16 hours without designer assignment.`,
          link: '/coordinator',
          is_urgent: true,
          is_read: false,
        });
      }

      // 2. Designer 8-hour reply SLA overdue
      if (
        timers.designer8h?.isOverdue &&
        inq.assigned_designer_id &&
        !sentSet.has(`${inq.id}:sla_designer_8h_overdue:usman`)
      ) {
        toInsert.push(
          {
            target_role: 'usman',
            target_user_id: inq.assigned_designer_id,
            event_type: 'sla_designer_8h_overdue',
            inquiry_id: inq.id,
            request_no: inq.reference_id,
            title: `8h Reply SLA Overdue: #${ref}`,
            message: `Inquiry #${ref} was assigned over 8 hours ago and still needs your first reply.`,
            link: `/inquiries/${inq.id}`,
            is_urgent: true,
            is_read: false,
          },
          {
            target_role: 'hamza',
            event_type: 'sla_designer_8h_overdue',
            inquiry_id: inq.id,
            request_no: inq.reference_id,
            title: `Designer 8h SLA Overdue: #${ref}`,
            message: `Assigned designer has not replied to Inquiry #${ref} within 8 hours.`,
            link: '/coordinator',
            is_urgent: true,
            is_read: false,
          }
        );
      }

      // 3. 24-hour master SLA overdue -> Alert BOTH Owner & Coordinator
      if (timers.master24h.isOverdue) {
        if (!sentSet.has(`${inq.id}:sla_master_24h_overdue:owner`)) {
          toInsert.push({
            target_role: 'owner',
            event_type: 'sla_master_24h_overdue',
            inquiry_id: inq.id,
            request_no: inq.reference_id,
            title: `24h Inquiry SLA Overdue: #${ref}`,
            message: `Inquiry #${ref} (${inq.garment_type || 'Custom Apparel'}) has exceeded the 24-hour response window.`,
            link: `/inquiries/${inq.id}`,
            is_urgent: true,
            is_read: false,
          });
        }
        if (!sentSet.has(`${inq.id}:sla_master_24h_overdue:hamza`)) {
          toInsert.push({
            target_role: 'hamza',
            event_type: 'sla_master_24h_overdue',
            inquiry_id: inq.id,
            request_no: inq.reference_id,
            title: `24h Inquiry SLA Overdue: #${ref}`,
            message: `Inquiry #${ref} has exceeded the 24-hour customer response window.`,
            link: '/coordinator',
            is_urgent: true,
            is_read: false,
          });
        }
      }
    }

    if (toInsert.length > 0) {
      await sb.from('notifications').insert(toInsert);
    }

    return NextResponse.json({ checked: inquiries.length, alertsCreated: toInsert.length });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'SLA check failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
