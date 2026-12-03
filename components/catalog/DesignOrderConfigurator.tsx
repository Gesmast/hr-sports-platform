'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  Check,
  Copy,
  FileSpreadsheet,
  Loader2,
  Plus,
  Ruler,
  Trash2,
  Upload,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { SizeChartModal } from '@/components/contact/SizeChartModal';
import type { CatalogDesign, OrderRosterEntry } from '@/types';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'] as const;

interface DesignOrderConfiguratorProps {
  design: CatalogDesign;
}

interface OrderConfirmation {
  orderId: string;
  orderNumber: string;
  orderType: 'bulk' | 'sample';
  unitPrice: number;
  itemsTotal: number;
  quantity: number;
}

export function DesignOrderConfigurator({ design }: DesignOrderConfiguratorProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const autoSubmitTriggered = useRef(false);

  const sortedTiers = useMemo(
    () => [...(design.tiers || [])].sort((a, b) => a.min_qty - b.min_qty),
    [design.tiers]
  );

  const defaultFabric = useMemo(() => {
    const list = design.fabrics || [];
    return list.find((f) => f.is_default) || list[0] || null;
  }, [design.fabrics]);

  const [selectedColorwayId, setSelectedColorwayId] = useState<string>(
    design.colorways?.[0]?.id || ''
  );
  const [selectedFabricId, setSelectedFabricId] = useState<string>(
    defaultFabric?.fabric_id || ''
  );
  const [activeImage, setActiveImage] = useState<string>(design.front_image_url);

  // Unified Size & Roster State
  const [inputMode, setInputMode] = useState<'sizes' | 'roster'>('sizes');
  const [sizeQuantities, setSizeQuantities] = useState<Record<string, number>>({
    XS: 0,
    S: 5,
    M: 5,
    L: 5,
    XL: 0,
    '2XL': 0,
    '3XL': 0,
  });
  const [rosterEntries, setRosterEntries] = useState<OrderRosterEntry[]>([]);

  // Customization & Shipping
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [logoName, setLogoName] = useState<string>('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [customizationNotes, setCustomizationNotes] = useState('');
  const [shipping, setShipping] = useState({
    fullName: '',
    company: '',
    email: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: '',
  });

  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const draftKey = `hr_catalog_draft_${design.slug}`;

  // Gallery images
  const galleryImages = useMemo(() => {
    const urls = [design.front_image_url];
    if (design.back_image_url) urls.push(design.back_image_url);
    for (const u of design.detail_image_urls || []) {
      if (u && !urls.includes(u)) urls.push(u);
    }
    return urls;
  }, [design]);

  // Derived size breakdown (roster overrides size inputs cleanly)
  const effectiveSizes = useMemo(() => {
    if (inputMode === 'roster' && rosterEntries.length > 0) {
      const counts: Record<string, number> = {};
      for (const r of rosterEntries) {
        const s = (r.size || 'M').toUpperCase();
        counts[s] = (counts[s] || 0) + 1;
      }
      return counts;
    }
    return sizeQuantities;
  }, [inputMode, rosterEntries, sizeQuantities]);

  const totalQty = useMemo(
    () => Object.values(effectiveSizes).reduce((acc, v) => acc + (Number(v) || 0), 0),
    [effectiveSizes]
  );

  const activeFabricLink = useMemo(
    () => (design.fabrics || []).find((f) => f.fabric_id === selectedFabricId) || defaultFabric,
    [design.fabrics, selectedFabricId, defaultFabric]
  );

  const isSampleOrder = totalQty > 0 && totalQty < design.moq;

  const activeTier = useMemo(() => {
    if (sortedTiers.length === 0) return null;
    for (const t of sortedTiers) {
      if (totalQty >= t.min_qty && (t.max_qty === null || totalQty <= t.max_qty)) {
        return t;
      }
    }
    if (totalQty < sortedTiers[0].min_qty) return sortedTiers[0];
    return sortedTiers[sortedTiers.length - 1];
  }, [sortedTiers, totalQty]);

  const unitPrice = useMemo(() => {
    const delta = Number(activeFabricLink?.price_delta || 0);
    const base =
      isSampleOrder && design.sample_price !== null && design.sample_price !== undefined
        ? Number(design.sample_price)
        : Number(activeTier?.unit_price || 0);
    return Math.max(0, Number((base + delta).toFixed(2)));
  }, [activeFabricLink, isSampleOrder, design.sample_price, activeTier]);

  const itemsTotal = useMemo(() => Number((unitPrice * totalQty).toFixed(2)), [unitPrice, totalQty]);

  // Persist draft in localStorage
  const saveDraft = useCallback(
    (pendingAutoSubmit = false) => {
      try {
        localStorage.setItem(
          draftKey,
          JSON.stringify({
            selectedColorwayId,
            selectedFabricId,
            inputMode,
            sizeQuantities,
            rosterEntries,
            logoUrl,
            logoName,
            customizationNotes,
            shipping,
            pendingAutoSubmit,
          })
        );
      } catch {
        // ignore storage errors
      }
    },
    [
      draftKey,
      selectedColorwayId,
      selectedFabricId,
      inputMode,
      sizeQuantities,
      rosterEntries,
      logoUrl,
      logoName,
      customizationNotes,
      shipping,
    ]
  );

  useEffect(() => {
    if (!confirmation) {
      saveDraft(false);
    }
  }, [saveDraft, confirmation]);

  const submitOrderRequest = useCallback(
    async (overridePayload?: {
      colorwayId: string;
      fabricId: string;
      sizeBreakdown: Record<string, number>;
      roster: OrderRosterEntry[];
      logo: string;
      notes: string;
      ship: typeof shipping;
    }) => {
      setSubmitting(true);
      setErrorMsg(null);
      try {
        const payload = overridePayload
          ? {
              designId: design.id,
              colorwayId: overridePayload.colorwayId || null,
              fabricId: overridePayload.fabricId || null,
              sizeBreakdown: overridePayload.sizeBreakdown,
              rosterEntries: overridePayload.roster,
              logoUrl: overridePayload.logo || null,
              customizationNotes: overridePayload.notes || null,
              shippingAddress: overridePayload.ship,
            }
          : {
              designId: design.id,
              colorwayId: selectedColorwayId || null,
              fabricId: selectedFabricId || null,
              sizeBreakdown: effectiveSizes,
              rosterEntries: inputMode === 'roster' ? rosterEntries : [],
              logoUrl: logoUrl || null,
              customizationNotes: customizationNotes || null,
              shippingAddress: shipping,
            };

        const res = await fetch('/api/orders/catalog', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || 'Could not submit order request');
        }

        localStorage.removeItem(draftKey);
        setConfirmation({
          orderId: json.orderId,
          orderNumber: json.orderNumber,
          orderType: json.orderType,
          unitPrice: json.unitPrice,
          itemsTotal: json.itemsTotal,
          quantity: Object.values(payload.sizeBreakdown).reduce((a, b) => a + b, 0),
        });
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Submission failed');
      } finally {
        setSubmitting(false);
      }
    },
    [
      design.id,
      selectedColorwayId,
      selectedFabricId,
      effectiveSizes,
      inputMode,
      rosterEntries,
      logoUrl,
      customizationNotes,
      shipping,
      draftKey,
    ]
  );

  // Restore draft on mount & auto-submit after login return
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.selectedColorwayId) setSelectedColorwayId(saved.selectedColorwayId);
      if (saved.selectedFabricId) setSelectedFabricId(saved.selectedFabricId);
      if (saved.inputMode) setInputMode(saved.inputMode);
      if (saved.sizeQuantities) setSizeQuantities(saved.sizeQuantities);
      if (saved.rosterEntries) setRosterEntries(saved.rosterEntries);
      if (saved.logoUrl) setLogoUrl(saved.logoUrl);
      if (saved.logoName) setLogoName(saved.logoName);
      if (saved.customizationNotes) setCustomizationNotes(saved.customizationNotes);
      if (saved.shipping) setShipping(saved.shipping);

      const shouldAuto =
        searchParams.get('autosubmit') === '1' &&
        saved.pendingAutoSubmit &&
        !autoSubmitTriggered.current;

      if (shouldAuto) {
        autoSubmitTriggered.current = true;
        const supabase = createClient();
        supabase.auth.getUser().then(({ data }) => {
          if (data.user && !data.user.is_anonymous) {
            const roster = saved.inputMode === 'roster' ? saved.rosterEntries || [] : [];
            const sizeMap: Record<string, number> = {};
            if (roster.length > 0) {
              for (const r of roster) {
                const s = String(r.size || 'M').toUpperCase();
                sizeMap[s] = (sizeMap[s] || 0) + 1;
              }
            } else {
              Object.assign(sizeMap, saved.sizeQuantities || {});
            }
            submitOrderRequest({
              colorwayId: saved.selectedColorwayId || '',
              fabricId: saved.selectedFabricId || '',
              sizeBreakdown: sizeMap,
              roster,
              logo: saved.logoUrl || '',
              notes: saved.customizationNotes || '',
              ship: saved.shipping,
            });
          }
        });
      }
    } catch {
      // ignore parse errors
    }
  }, [draftKey, searchParams, submitOrderRequest]);

  const handleLogoUpload = async (file: File) => {
    setUploadingLogo(true);
    setErrorMsg(null);
    try {
      const signRes = await fetch('/api/uploads/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
        }),
      });
      const signJson = await signRes.json();
      if (!signRes.ok) throw new Error(signJson.error || 'Could not prepare upload');

      const putRes = await fetch(signJson.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!putRes.ok) throw new Error('Upload to storage failed');

      setLogoUrl(signJson.fileUrl);
      setLogoName(file.name);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Logo upload failed');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleExcelRosterImport = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      const parsed: OrderRosterEntry[] = rows
        .map((r) => ({
          player_name: String(r.Name || r.name || r['Player Name'] || '').trim() || null,
          player_number: String(r.Number || r.number || r['Jersey Number'] || '').trim() || null,
          size: String(r.Size || r.size || 'M').trim().toUpperCase(),
          notes: String(r.Notes || r.notes || '').trim() || null,
        }))
        .filter((r) => r.size);

      if (parsed.length === 0) {
        setErrorMsg('No roster rows found. Include columns: Name, Number, Size.');
        return;
      }
      setInputMode('roster');
      setRosterEntries(parsed);
      setErrorMsg(null);
    } catch {
      setErrorMsg('Could not read spreadsheet. Please use XLSX or CSV with Name, Number, Size columns.');
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (totalQty <= 0) {
      setErrorMsg('Please select at least 1 piece.');
      return;
    }

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || user.is_anonymous) {
      saveDraft(true);
      const nextUrl = `/apparel/design/${design.slug}?autosubmit=1`;
      router.push(`/login?next=${encodeURIComponent(nextUrl)}`);
      return;
    }

    await submitOrderRequest();
  };

  if (confirmation) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 sm:p-10 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-widest text-[#6E6E73]">
              Status: Pending Material Check
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1D1D1F]">
              Order request received
            </h1>
            <p className="text-sm text-[#6E6E73] leading-relaxed">
              Your request has been sent to our factory team in Lahore for material and colorway verification. Production begins only after confirmation.
            </p>
          </div>

          <div className="rounded-xl bg-[#F5F5F7] p-5 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#6E6E73]">Order Reference</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(confirmation.orderNumber);
                  setCopiedRef(true);
                  setTimeout(() => setCopiedRef(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1D1D1F]"
              >
                #{confirmation.orderNumber}
                {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5 text-[#6E6E73]" />}
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#6E6E73]">Order Type</span>
              <span className="text-[#1D1D1F] capitalize">{confirmation.orderType} Order</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#6E6E73]">Quantity</span>
              <span className="text-[#1D1D1F]">{confirmation.quantity} pieces</span>
            </div>
            <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-3">
              <span className="text-[#6E6E73]">Items Subtotal</span>
              <span className="font-semibold text-[#1D1D1F]">
                ${confirmation.itemsTotal.toFixed(2)} USD
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/portal/orders/${encodeURIComponent(confirmation.orderNumber)}`}
              className="px-5 py-2.5 rounded-lg bg-[#1D1D1F] text-white text-sm font-medium hover:bg-black transition"
            >
              View Order in Portal
            </Link>
            <Link
              href="/custom-sportswear/cricket"
              className="px-5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm font-medium text-[#1D1D1F] hover:border-[#1D1D1F] transition"
            >
              Browse More Designs
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 bg-white">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        {/* Left: 2D Artwork Viewer & Colorways */}
        <div className="lg:col-span-6 space-y-5">
          <div className="aspect-[4/3] w-full rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] flex items-center justify-center p-8 overflow-hidden">
            <img
              src={activeImage}
              alt={design.title}
              className="w-full h-full object-contain"
            />
          </div>

          {galleryImages.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {galleryImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(img)}
                  className={`w-20 h-20 rounded-xl bg-[#F5F5F7] border p-2 shrink-0 transition ${
                    activeImage === img ? 'border-[#1D1D1F]' : 'border-[#E5E7EB] hover:border-[#6E6E73]'
                  }`}
                >
                  <img src={img} alt={`View ${idx + 1}`} className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}

          {/* Colorway Selector */}
          {design.colorways && design.colorways.length > 0 && (
            <div className="pt-2 space-y-2.5">
              <div className="text-xs font-medium uppercase tracking-wider text-[#6E6E73]">
                Colorway:{' '}
                <span className="text-[#1D1D1F]">
                  {design.colorways.find((c) => c.id === selectedColorwayId)?.name}
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {design.colorways.map((cw) => {
                  const selected = cw.id === selectedColorwayId;
                  return (
                    <button
                      key={cw.id}
                      type="button"
                      onClick={() => {
                        setSelectedColorwayId(cw.id);
                        if (cw.preview_image_url) setActiveImage(cw.preview_image_url);
                      }}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition ${
                        selected
                          ? 'border-[#1D1D1F] bg-[#F5F5F7] text-[#1D1D1F]'
                          : 'border-[#E5E7EB] bg-white text-[#6E6E73] hover:border-[#1D1D1F]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-[#E5E7EB]"
                        style={{ backgroundColor: cw.hex_primary }}
                      />
                      <span>{cw.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Configuration & Order Request Form */}
        <form onSubmit={handleFormSubmit} className="lg:col-span-6 space-y-7">
          <div className="space-y-2 border-b border-[#E5E7EB] pb-5">
            <div className="flex items-center justify-between text-xs text-[#6E6E73]">
              <span>SKU: {design.sku}</span>
              <span>
                Production: {design.lead_time_min_days}–{design.lead_time_max_days} business days
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1D1D1F]">
              {design.title}
            </h1>
            {design.description && (
              <p className="text-sm text-[#6E6E73] leading-relaxed">{design.description}</p>
            )}
          </div>

          {/* Volume Pricing Tiers */}
          {sortedTiers.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium uppercase tracking-wider text-[#6E6E73]">
                Volume Pricing (USD / piece)
              </div>
              <div className="grid grid-cols-3 gap-2">
                {sortedTiers.map((tier) => {
                  const isCurrent = activeTier?.id === tier.id && !isSampleOrder;
                  const label = tier.max_qty
                    ? `${tier.min_qty}–${tier.max_qty}`
                    : `${tier.min_qty}+`;
                  return (
                    <div
                      key={tier.id}
                      className={`p-3 rounded-xl border text-center transition ${
                        isCurrent
                          ? 'border-[#1D1D1F] bg-[#F5F5F7]'
                          : 'border-[#E5E7EB] bg-white'
                      }`}
                    >
                      <div className="text-xs text-[#6E6E73]">{label} pcs</div>
                      <div className="text-sm font-semibold text-[#1D1D1F] mt-0.5">
                        ${Number(tier.unit_price).toFixed(2)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Fabric Selector */}
          {design.fabrics && design.fabrics.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium uppercase tracking-wider text-[#6E6E73]">
                Fabric Selection
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {design.fabrics.map((link) => {
                  const selected = link.fabric_id === selectedFabricId;
                  return (
                    <button
                      key={link.fabric_id}
                      type="button"
                      onClick={() => setSelectedFabricId(link.fabric_id)}
                      className={`p-3 rounded-xl border text-left transition ${
                        selected
                          ? 'border-[#1D1D1F] bg-[#F5F5F7]'
                          : 'border-[#E5E7EB] bg-white hover:border-[#6E6E73]'
                      }`}
                    >
                      <div className="text-sm font-medium text-[#1D1D1F]">
                        {link.fabric?.name}
                      </div>
                      <div className="text-xs text-[#6E6E73] mt-0.5 flex items-center justify-between">
                        <span>{link.fabric?.gsm ? `${link.fabric.gsm} GSM` : 'Standard weight'}</span>
                        {Number(link.price_delta) !== 0 && (
                          <span>
                            {Number(link.price_delta) > 0 ? '+' : ''}$
                            {Number(link.price_delta).toFixed(2)}/pc
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Unified Sizes & Roster */}
          <div className="space-y-3 border-t border-[#E5E7EB] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInputMode('sizes')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                    inputMode === 'sizes'
                      ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                      : 'bg-white text-[#1D1D1F] border-[#E5E7EB]'
                  }`}
                >
                  Size Quantities
                </button>
                {design.allow_roster_input && (
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode('roster');
                      if (rosterEntries.length === 0) {
                        setRosterEntries([{ player_name: '', player_number: '', size: 'M' }]);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                      inputMode === 'roster'
                        ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                        : 'bg-white text-[#1D1D1F] border-[#E5E7EB]'
                    }`}
                  >
                    Player Roster
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSizeChartOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D1D1F] hover:underline"
              >
                <Ruler className="w-3.5 h-3.5" />
                Size Chart
              </button>
            </div>

            {inputMode === 'sizes' ? (
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {SIZES.map((sz) => (
                  <div key={sz} className="space-y-1">
                    <label className="block text-center text-xs font-medium text-[#6E6E73]">
                      {sz}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={sizeQuantities[sz] ?? 0}
                      onChange={(e) =>
                        setSizeQuantities((prev) => ({
                          ...prev,
                          [sz]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full px-2 py-2 text-center text-sm rounded-lg border border-[#E5E7EB] text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      setRosterEntries((prev) => [
                        ...prev,
                        { player_name: '', player_number: '', size: 'M' },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1D1D1F] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Player
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E6E73] cursor-pointer hover:text-[#1D1D1F]">
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Import Excel / CSV
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleExcelRosterImport(e.target.files[0])}
                    />
                  </label>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {rosterEntries.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        value={row.player_name || ''}
                        onChange={(e) =>
                          setRosterEntries((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, player_name: e.target.value } : r))
                          )
                        }
                        placeholder="Player name"
                        className="col-span-5 px-2.5 py-1.5 text-xs rounded-lg border border-[#E5E7EB]"
                      />
                      <input
                        value={row.player_number || ''}
                        onChange={(e) =>
                          setRosterEntries((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, player_number: e.target.value } : r
                            )
                          )
                        }
                        placeholder="#"
                        className="col-span-3 px-2.5 py-1.5 text-xs rounded-lg border border-[#E5E7EB]"
                      />
                      <select
                        value={row.size}
                        onChange={(e) =>
                          setRosterEntries((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, size: e.target.value } : r))
                          )
                        }
                        className="col-span-3 px-2 py-1.5 text-xs rounded-lg border border-[#E5E7EB] bg-white"
                      >
                        {SIZES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setRosterEntries((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 text-[#6E6E73] hover:text-[#1D1D1F] justify-self-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isSampleOrder && (
              <div className="rounded-lg bg-[#F5F5F7] border border-[#E5E7EB] px-3.5 py-2.5 text-xs text-[#1D1D1F]">
                Below {design.moq} pieces this is a sample order (50% advance, 50% after packing and shipping label verification).
              </div>
            )}
          </div>

          {/* Logo Upload & Notes */}
          {design.allow_logo_upload && (
            <div className="space-y-3 border-t border-[#E5E7EB] pt-5">
              <div className="text-xs font-medium uppercase tracking-wider text-[#6E6E73]">
                Logo & Customization Notes (Optional)
              </div>
              <div className="flex items-center gap-3">
                <label className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#1D1D1F] cursor-pointer hover:border-[#1D1D1F] inline-flex items-center gap-2">
                  {uploadingLogo ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {logoName ? `Uploaded: ${logoName}` : 'Upload Team Logo / Artwork'}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleLogoUpload(e.target.files[0])}
                  />
                </label>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogoUrl('');
                      setLogoName('');
                    }}
                    className="text-xs text-[#6E6E73] hover:text-[#1D1D1F]"
                  >
                    Remove
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                value={customizationNotes}
                onChange={(e) => setCustomizationNotes(e.target.value)}
                placeholder="Logo placement (e.g. left chest), custom color notes, or collar preference..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E5E7EB] text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]"
              />
            </div>
          )}

          {/* Shipping Address */}
          <div className="space-y-3 border-t border-[#E5E7EB] pt-5">
            <div className="text-xs font-medium uppercase tracking-wider text-[#6E6E73]">
              Delivery Details
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={shipping.fullName}
                onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                placeholder="Full Name *"
                className="px-3.5 py-2 text-sm rounded-lg border border-[#E5E7EB]"
              />
              <input
                value={shipping.company}
                onChange={(e) => setShipping({ ...shipping, company: e.target.value })}
                placeholder="Club / Company Name"
                className="px-3.5 py-2 text-sm rounded-lg border border-[#E5E7EB]"
              />
              <input
                required
                value={shipping.phone}
                onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                placeholder="Phone / WhatsApp *"
                className="px-3.5 py-2 text-sm rounded-lg border border-[#E5E7EB]"
              />
              <input
                required
                value={shipping.country}
                onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                placeholder="Country *"
                className="px-3.5 py-2 text-sm rounded-lg border border-[#E5E7EB]"
              />
              <input
                required
                value={shipping.street}
                onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                placeholder="Street Address *"
                className="sm:col-span-2 px-3.5 py-2 text-sm rounded-lg border border-[#E5E7EB]"
              />
              <input
                required
                value={shipping.city}
                onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                placeholder="City *"
                className="px-3.5 py-2 text-sm rounded-lg border border-[#E5E7EB]"
              />
              <input
                value={shipping.postalCode}
                onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                placeholder="Postal / ZIP Code"
                className="px-3.5 py-2 text-sm rounded-lg border border-[#E5E7EB]"
              />
            </div>
          </div>

          {/* Totals & Submit */}
          <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-5 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6E6E73]">
                {totalQty} pieces × ${unitPrice.toFixed(2)}
              </span>
              <span className="font-semibold text-[#1D1D1F]">
                ${itemsTotal.toFixed(2)} USD
              </span>
            </div>
            <p className="text-xs text-[#6E6E73]">
              Shipping and duties are quoted separately when we confirm your order.
            </p>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-white border border-[#1D1D1F] text-xs text-[#1D1D1F]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#1D1D1F] hover:bg-black text-white text-sm font-medium transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit Order Request
            </button>
            <p className="text-[11px] text-center text-[#6E6E73]">
              No payment is charged now. Our factory confirms material availability before production begins.
            </p>
          </div>
        </form>
      </div>

      <SizeChartModal isOpen={sizeChartOpen} onClose={() => setSizeChartOpen(false)} />
    </div>
  );
}
