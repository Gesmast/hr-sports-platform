const { createClient } = require('@supabase/supabase-js');
const crypto = require('crypto');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://pkbyeviilqdzlcvwndnd.supabase.co';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBrYnlldmlpbHFkemxjdnduZG5kIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MDM0NzE2NiwiZXhwIjoyMTA1OTIzMTY2fQ.ES31Zo4-DcTXwoyL8_dKFRuAdKBSzqE4AYyLAERm0Eg';

const supabase = createClient(supabaseUrl, serviceRoleKey);

function computeHash(content) {
  return crypto.createHash('sha256').update(content.trim().replace(/\s+/g, ' ')).digest('hex');
}

async function seed() {
  console.log('Seeding Website Video Slots...');

  const videoSlots = [
    {
      slot_key: 'hero_reel_1',
      label: 'Hero Reel 1: Athletic Precision',
      page_section: 'Home - Hero Section',
      aspect_ratio: '9:16',
      max_duration_seconds: 30,
      current_video_url: '/hero-section-videos/new-video-1.mp4',
      poster_image_url: null,
      focal_point_x: 50,
      focal_point_y: 50,
      zoom_level: 1.0,
      video_metadata: { source: 'local_preset', format: 'mp4' }
    },
    {
      slot_key: 'hero_reel_2',
      label: 'Hero Reel 2: Performance Fabric Flow',
      page_section: 'Home - Hero Section',
      aspect_ratio: '9:16',
      max_duration_seconds: 30,
      current_video_url: '/hero-section-videos/hero-video-2.mp4',
      poster_image_url: null,
      focal_point_x: 50,
      focal_point_y: 50,
      zoom_level: 1.0,
      video_metadata: { source: 'local_preset', format: 'mp4' }
    },
    {
      slot_key: 'hero_reel_3',
      label: 'Hero Reel 3: Sublimation In Motion',
      page_section: 'Home - Hero Section',
      aspect_ratio: '9:16',
      max_duration_seconds: 30,
      current_video_url: '/hero-section-videos/hero-video-3.mp4',
      poster_image_url: null,
      focal_point_x: 50,
      focal_point_y: 50,
      zoom_level: 1.0,
      video_metadata: { source: 'local_preset', format: 'mp4' }
    },
    {
      slot_key: 'process_step_1_design',
      label: 'Process Step 1: 3D CAD & Vector Design',
      page_section: 'Home - How We Work Process',
      aspect_ratio: '16:9',
      max_duration_seconds: 60,
      current_video_url: '/process-videos/design-1.mp4',
      poster_image_url: null,
      focal_point_x: 50,
      focal_point_y: 50,
      zoom_level: 1.0,
      video_metadata: { stage: 'design', step: '01' }
    },
    {
      slot_key: 'process_step_2_cutting',
      label: 'Process Step 2: Precision Hand Cutting',
      page_section: 'Home - How We Work Process',
      aspect_ratio: '16:9',
      max_duration_seconds: 60,
      current_video_url: '/process-videos/cutting-1.mp4',
      poster_image_url: null,
      focal_point_x: 50,
      focal_point_y: 50,
      zoom_level: 1.0,
      video_metadata: { stage: 'cutting', step: '02' }
    },
    {
      slot_key: 'process_step_3_printing_1',
      label: 'Process Step 3A: Sublimation Plotter Printing',
      page_section: 'Home - How We Work Process',
      aspect_ratio: '16:9',
      max_duration_seconds: 60,
      current_video_url: '/process-videos/printing-1.mp4',
      poster_image_url: null,
      focal_point_x: 50,
      focal_point_y: 50,
      zoom_level: 1.0,
      video_metadata: { stage: 'printing', step: '03', sub: 1 }
    },
    {
      slot_key: 'process_step_3_printing_2',
      label: 'Process Step 3B: High-Heat Calender Fusion',
      page_section: 'Home - How We Work Process',
      aspect_ratio: '16:9',
      max_duration_seconds: 60,
      current_video_url: '/process-videos/printing-2.mp4',
      poster_image_url: null,
      focal_point_x: 50,
      focal_point_y: 50,
      zoom_level: 1.0,
      video_metadata: { stage: 'printing', step: '03', sub: 2 }
    },
    {
      slot_key: 'process_step_4_stitching',
      label: 'Process Step 4: 4-Needle Flatlock Assembly',
      page_section: 'Home - How We Work Process',
      aspect_ratio: '16:9',
      max_duration_seconds: 60,
      current_video_url: '/process-videos/stitching-1.mp4',
      poster_image_url: null,
      focal_point_x: 50,
      focal_point_y: 50,
      zoom_level: 1.0,
      video_metadata: { stage: 'stitching', step: '04' }
    },
    {
      slot_key: 'process_step_5_packing_1',
      label: 'Process Step 5A: AQL 1.0 Quality Inspection',
      page_section: 'Home - How We Work Process',
      aspect_ratio: '16:9',
      max_duration_seconds: 60,
      current_video_url: '/process-videos/packing-1.mp4',
      poster_image_url: null,
      focal_point_x: 50,
      focal_point_y: 50,
      zoom_level: 1.0,
      video_metadata: { stage: 'packing', step: '05', sub: 1 }
    },
    {
      slot_key: 'process_step_5_packing_2',
      label: 'Process Step 5B: Custom Tagging & Global Air Dispatch',
      page_section: 'Home - How We Work Process',
      aspect_ratio: '16:9',
      max_duration_seconds: 60,
      current_video_url: '/process-videos/packing-2.mp4',
      poster_image_url: null,
      focal_point_x: 50,
      focal_point_y: 50,
      zoom_level: 1.0,
      video_metadata: { stage: 'packing', step: '05', sub: 2 }
    }
  ];

  for (const slot of videoSlots) {
    const { error } = await supabase
      .from('website_video_slots')
      .upsert(slot, { onConflict: 'slot_key' });
    if (error) console.error(`Error upserting slot ${slot.slot_key}:`, error);
    else console.log(`✓ Slot ${slot.slot_key} ready`);
  }

  console.log('\nSeeding Policies...');

  const initialPolicies = [
    {
      slug: 'shipping-and-returns',
      title: 'Shipping & Returns Policy',
      status: 'active',
      content_updated_at: '2026-02-26T00:00:00Z',
      content: `<h2>1. Shipping &amp; Delivery Policy</h2>
<h3>Production Lead Times &amp; Order Processing</h3>
<ul>
  <li><strong>Pre-Production Samples:</strong> Custom sample orders are cut, printed, sewn, and dispatched within <strong>7–10 Business Days</strong> upon digital mockup and tech pack approval.</li>
  <li><strong>Bulk Production Orders:</strong> Standard production cycles require <strong>3–4 Weeks (21–28 Days)</strong> following sample sign-off, varying based on order volume and technical construction (sublimation, embroidery, custom trims).</li>
  <li>Orders are dispatched on business working days Monday through Saturday. Factory production is paused during recognized national holidays.</li>
</ul>

<h3>International Air Express Freight</h3>
<p>All international orders are dispatched via tier-1 global express couriers (DHL Express, FedEx Priority, and UPS Worldwide). Tracking numbers and airway bills (AWB) are uploaded directly to your Client Dashboard within 24 hours of factory clearance.</p>
<ul>
  <li><strong>North America (USA &amp; Canada):</strong> 4–6 business days in transit.</li>
  <li><strong>United Kingdom &amp; European Union:</strong> 3–5 business days in transit.</li>
  <li><strong>Australia &amp; New Zealand:</strong> 5–7 business days in transit.</li>
  <li><strong>Middle East &amp; GCC:</strong> 3–4 business days in transit.</li>
</ul>

<h2>2. Returns, Claims &amp; Quality Guarantee</h2>
<p>Because every garment produced by HR Sports is custom-engineered and manufactured to client-approved tech packs and size specifications, custom bulk goods cannot be restocked for general resale. However, we stand behind our workmanship with strict contractual quality guarantees.</p>
<h3>Defective or Non-Conforming Orders</h3>
<p>If garments arrive with documented manufacturing defects (such as skipped stitches, seam failures, color misprints deviating from approved strike-offs, or sizing outside international tolerance thresholds), clients must submit a formal inspection claim through their Client Portal within <strong>14 calendar days</strong> of parcel delivery.</p>`
    },
    {
      slug: 'privacy-policy',
      title: 'Privacy Policy',
      status: 'active',
      content_updated_at: '2026-02-26T00:00:00Z',
      content: `<h2>1. Information We Collect</h2>
<p>This Privacy Policy describes how <strong>HR Sports</strong> collects, uses, and discloses your personal and business information when you visit, request quotes, or purchase custom athletic apparel and sportswear manufacturing services from hrsports.com or interact with our client portal.</p>
<p>We collect information directly from you when you submit technical specifications, request formal quotations, upload vector artwork, or communicate with our operations staff.</p>

<h3>Types of Data Collected</h3>
<ul>
  <li><strong>Contact Data:</strong> Full name, professional email address, WhatsApp or phone number, corporate delivery address, and company/club name.</li>
  <li><strong>Technical Specifications:</strong> CAD mockups, pantone color codes, garment rosters, size breakdowns, and player customization lists.</li>
  <li><strong>Commercial Transactions:</strong> Quote receipts, proforma invoices, delivery terms, and wire transfer confirmations. We do not store credit card credentials on front-facing servers.</li>
</ul>

<h2>2. Data Security &amp; Confidentiality</h2>
<p>We maintain strict commercial non-disclosure protocols regarding your proprietary CAD vectors, unreleased team uniforms, and brand artwork. Your technical files are hosted in private encrypted cloud storage and shared exclusively with designated factory pattern cutters and sublimation technicians.</p>`
    },
    {
      slug: 'terms-of-service',
      title: 'Terms of Service',
      status: 'active',
      content_updated_at: '2026-02-26T00:00:00Z',
      content: `<h2>1. Commercial Manufacturing Agreement</h2>
<p>By commissioning custom sportswear production, approving digital mockups, or remitting payment to <strong>HR Sports</strong>, you enter into a binding commercial manufacturing agreement subject to these Terms of Service.</p>

<h3>Order Confirmation &amp; Deposit</h3>
<ul>
  <li>Custom production begins strictly after receipt of the agreed <strong>50% advance deposit</strong> and written sign-off on technical mockups and size breakdowns.</li>
  <li>The remaining <strong>50% balance</strong> is payable upon completion of production and before final air dispatch, substantiated by high-resolution factory inspection photos and quality clearance certificates.</li>
</ul>

<h2>2. Intellectual Property &amp; Trademarks</h2>
<p>Clients warrant that they own or hold legitimate commercial licenses for all trademarks, logos, crests, and sponsor branding submitted for embroidery, sublimation, or heat transfer. HR Sports assumes zero liability for trademark infringements resulting from unauthorized client submissions.</p>

<h2>3. Production Tolerances</h2>
<p>In accordance with international textile manufacturing standards, physical garments may exhibit allowable sizing variations of ±0.5 inches (1.27 cm) across chest and length measurements due to heat shrinkage in sublimation calenders and hand-cut fabric drape.</p>`
    }
  ];

  for (const pol of initialPolicies) {
    const hash = computeHash(pol.content);
    
    // 1. Upsert policy row
    const { data: policyData, error: policyErr } = await supabase
      .from('policies')
      .upsert({
        slug: pol.slug,
        title: pol.title,
        status: pol.status,
        content_hash: hash,
        content_updated_at: pol.content_updated_at,
        updated_at: new Date().toISOString()
      }, { onConflict: 'slug' })
      .select('id')
      .single();

    if (policyErr) {
      console.error(`Error saving policy ${pol.slug}:`, policyErr);
      continue;
    }

    // 2. Insert initial version
    const { error: verErr } = await supabase
      .from('policy_versions')
      .insert({
        policy_id: policyData.id,
        version_number: 1,
        content: pol.content,
        content_hash: hash,
        change_summary: 'Initial baseline policy imported from live website'
      });

    if (verErr) console.error(`Error inserting version for ${pol.slug}:`, verErr);
    else console.log(`✓ Policy ${pol.slug} seeded with version 1`);
  }

  console.log('\nSeeding completed successfully!');
}

seed().catch(console.error);
