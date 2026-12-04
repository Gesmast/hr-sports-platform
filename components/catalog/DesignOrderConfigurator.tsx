'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Layers,
  Loader2,
  Plus,
  Ruler,
  Shield,
  ShoppingBag,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { SizeChartModal } from '@/components/contact/SizeChartModal';
import { buildGoogleFontsHref, resolveGoogleFontName } from '@/lib/catalog-fonts';
import type {
  CatalogDesign,
  CustomizationSchema,
  DesignDraft,
  OrderRosterEntry,
} from '@/types';

async function safeJson(res: Response): Promise<Record<string, any>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'] as const;

const DEFAULT_SCHEMA: CustomizationSchema = {
  logoSlots: ['Club / Company Logo', 'Sponsor Logo', 'Right Sleeve', 'Left Sleeve'],
  enableNameStyle: true,
  enableNumberStyle: true,
  enableTeamName: true,
  allowedFonts: ['Bebas Neue', 'Graduate', 'Anton', 'Oswald', 'Montserrat'],
  allowedTextColors: [
    { name: 'White', hex: '#FFFFFF' },
    { name: 'Black', hex: '#111827' },
    { name: 'Gold', hex: '#F59E0B' },
    { name: 'Royal Blue', hex: '#1E40AF' },
    { name: 'Crimson', hex: '#DC2626' },
  ],
};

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

type StepKey = 'style' | 'logos' | 'personalize' | 'order';

export function DesignOrderConfigurator({ design }: DesignOrderConfiguratorProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const autoSubmitTriggered = useRef(false);
  const didRestoreRef = useRef(false);

  const schema: CustomizationSchema = useMemo(
    () => ({
      ...DEFAULT_SCHEMA,
      ...(design.customization_schema || {}),
    }),
    [design.customization_schema]
  );

  const collarOptions = useMemo(
    () => (Array.isArray(design.collar_options) ? design.collar_options : []),
    [design.collar_options]
  );

  const sortedTiers = useMemo(
    () => [...(design.tiers || [])].sort((a, b) => a.min_qty - b.min_qty),
    [design.tiers]
  );

  const defaultFabric = useMemo(() => {
    const list = design.fabrics || [];
    return list.find((f) => f.is_default) || list[0] || null;
  }, [design.fabrics]);

  // Visible tabs based on listing configuration
  const showLogosTab = design.allow_logo_upload && schema.logoSlots.length > 0;
  const showPersonalizeTab =
    schema.enableNameStyle || schema.enableNumberStyle || schema.enableTeamName;

  const tabs = useMemo(() => {
    const list: Array<{ key: StepKey; label: string; icon: React.ReactNode }> = [
      { key: 'style', label: 'Style', icon: <Layers className="w-3.5 h-3.5" /> },
    ];
    if (showLogosTab) {
      list.push({ key: 'logos', label: 'Logos', icon: <Shield className="w-3.5 h-3.5" /> });
    }
    if (showPersonalizeTab) {
      list.push({
        key: 'personalize',
        label: 'Name & No.',
        icon: <Type className="w-3.5 h-3.5" />,
      });
    }
    list.push({ key: 'order', label: 'Order', icon: <ShoppingBag className="w-3.5 h-3.5" /> });
    return list;
  }, [showLogosTab, showPersonalizeTab]);

  const [activeTab, setActiveTab] = useState<StepKey>('style');
  const [openStyleSection, setOpenStyleSection] = useState<'colorway' | 'collar' | 'fabric' | 'pricing' | null>('colorway');
  const [openLogoSlot, setOpenLogoSlot] = useState<string | null>(schema.logoSlots[0] || null);
  const [openAccordion, setOpenAccordion] = useState<'name' | 'number' | 'team' | null>('name');
  const [openOrderSection, setOpenOrderSection] = useState<'sizes' | 'shipping' | null>('sizes');

  // Gallery slider state
  const galleryImages = useMemo(() => {
    const urls = [design.front_image_url];
    if (design.back_image_url && !urls.includes(design.back_image_url)) {
      urls.push(design.back_image_url);
    }
    for (const u of design.detail_image_urls || []) {
      if (u && !urls.includes(u)) urls.push(u);
    }
    return urls;
  }, [design]);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [overridePreviewUrl, setOverridePreviewUrl] = useState<string | null>(null);
  const activeImage = overridePreviewUrl || galleryImages[activeImageIndex] || design.front_image_url;

  // Selections
  const [selectedColorwayId, setSelectedColorwayId] = useState<string>(
    design.colorways?.[0]?.id || ''
  );
  const [selectedFabricId, setSelectedFabricId] = useState<string>(
    defaultFabric?.fabric_id || ''
  );
  const [selectedCollarName, setSelectedCollarName] = useState<string>(
    collarOptions[0]?.name || ''
  );

  // Logos per slot
  const [slotLogos, setSlotLogos] = useState<Record<string, { url: string; name: string }>>({});
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  // Name / Number / Team Name personalization
  const defaultFont = schema.allowedFonts[0] || 'Bebas Neue';
  const fontsHref = useMemo(() => buildGoogleFontsHref(schema.allowedFonts), [schema.allowedFonts]);
  const defaultTextColor = schema.allowedTextColors[0]?.name || 'White';
  const [nameStyle, setNameStyle] = useState({
    style: 'Straight',
    font: defaultFont,
    color: defaultTextColor,
    position: 'Upper Back',
  });
  const [numberStyle, setNumberStyle] = useState({
    style: 'Back Only',
    font: defaultFont,
    color: defaultTextColor,
    position: 'Center Back',
  });
  const [teamName, setTeamName] = useState({
    text: '',
    font: defaultFont,
    color: defaultTextColor,
    position: 'Center Chest',
  });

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

  // Notes & Shipping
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

  // Saved Drafts Drawer
  const [savedDrafts, setSavedDrafts] = useState<DesignDraft[]>([]);
  const [draftsModalOpen, setDraftsModalOpen] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftSavedNotice, setDraftSavedNotice] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);

  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const draftKey = `hr_catalog_draft_${design.slug}`;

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

  const activeCollar = useMemo(
    () => collarOptions.find((c) => c.name === selectedCollarName) || collarOptions[0] || null,
    [collarOptions, selectedCollarName]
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
    const fabDelta = Number(activeFabricLink?.price_delta || 0);
    const colDelta = Number(activeCollar?.price_delta || 0);
    const base =
      isSampleOrder && design.sample_price !== null && design.sample_price !== undefined
        ? Number(design.sample_price)
        : Number(activeTier?.unit_price || 0);
    return Math.max(0, Number((base + fabDelta + colDelta).toFixed(2)));
  }, [activeFabricLink, activeCollar, isSampleOrder, design.sample_price, activeTier]);

  const itemsTotal = useMemo(() => Number((unitPrice * totalQty).toFixed(2)), [unitPrice, totalQty]);

  // Clicking a pricing tier updates size quantities to match that tier's min_qty
  const handleSelectTier = (minQty: number) => {
    setInputMode('sizes');
    const perSize = Math.floor(minQty / 3);
    const rem = minQty - perSize * 3;
    setSizeQuantities({
      XS: 0,
      S: perSize,
      M: perSize + rem,
      L: perSize,
      XL: 0,
      '2XL': 0,
      '3XL': 0,
    });
  };

  const buildSnapshot = useCallback(
    () => ({
      selectedColorwayId,
      selectedFabricId,
      selectedCollarName,
      slotLogos,
      nameStyle,
      numberStyle,
      teamName,
      inputMode,
      sizeQuantities,
      rosterEntries,
      customizationNotes,
      shipping,
    }),
    [
      selectedColorwayId,
      selectedFabricId,
      selectedCollarName,
      slotLogos,
      nameStyle,
      numberStyle,
      teamName,
      inputMode,
      sizeQuantities,
      rosterEntries,
      customizationNotes,
      shipping,
    ]
  );

  const applySnapshot = useCallback((saved: Record<string, any>) => {
    if (saved.selectedColorwayId) setSelectedColorwayId(saved.selectedColorwayId);
    if (saved.selectedFabricId) setSelectedFabricId(saved.selectedFabricId);
    if (saved.selectedCollarName) setSelectedCollarName(saved.selectedCollarName);
    if (saved.slotLogos) setSlotLogos(saved.slotLogos);
    if (saved.nameStyle) setNameStyle(saved.nameStyle);
    if (saved.numberStyle) setNumberStyle(saved.numberStyle);
    if (saved.teamName) setTeamName(saved.teamName);
    if (saved.inputMode) setInputMode(saved.inputMode);
    if (saved.sizeQuantities) setSizeQuantities(saved.sizeQuantities);
    if (saved.rosterEntries) setRosterEntries(saved.rosterEntries);
    if (saved.customizationNotes !== undefined) setCustomizationNotes(saved.customizationNotes);
    if (saved.shipping) setShipping(saved.shipping);
  }, []);

  const fetchSavedDrafts = useCallback(async () => {
    try {
      const res = await fetch(`/api/drafts?designId=${encodeURIComponent(design.id)}`);
      if (!res.ok) return;
      const json = await safeJson(res);
      setSavedDrafts(json.drafts || []);
    } catch {
      // ignore
    }
  }, [design.id]);

  useEffect(() => {
    fetchSavedDrafts();
  }, [fetchSavedDrafts]);

  const saveLocalDraft = useCallback(
    (pendingAutoSubmit = false) => {
      try {
        localStorage.setItem(
          draftKey,
          JSON.stringify({ ...buildSnapshot(), pendingAutoSubmit })
        );
      } catch {
        // ignore
      }
    },
    [draftKey, buildSnapshot]
  );

  useEffect(() => {
    if (!confirmation) {
      saveLocalDraft(false);
    }
  }, [saveLocalDraft, confirmation]);

  const handleSaveServerDraft = async () => {
    setSavingDraft(true);
    setErrorMsg(null);
    try {
      const cwName = design.colorways?.find((c) => c.id === selectedColorwayId)?.name || 'Custom';
      const res = await fetch('/api/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftId: activeDraftId,
          designId: design.id,
          designSlug: design.slug,
          title: `${design.title} — ${cwName} (${totalQty} pcs)`,
          draftData: buildSnapshot(),
        }),
      });
      const json = await safeJson(res);
      if (!res.ok) throw new Error(json.error || 'Could not save draft');
      if (json.draft?.id) setActiveDraftId(json.draft.id);
      setDraftSavedNotice(true);
      setTimeout(() => setDraftSavedNotice(false), 3000);
      await fetchSavedDrafts();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save draft');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleDeleteDraft = async (id: string) => {
    await fetch(`/api/drafts/${id}`, { method: 'DELETE' });
    if (activeDraftId === id) setActiveDraftId(null);
    await fetchSavedDrafts();
  };

  const submitOrderRequest = useCallback(
    async (override?: Record<string, any>) => {
      setSubmitting(true);
      setErrorMsg(null);
      try {
        const snap = override || buildSnapshot();
        const roster = snap.inputMode === 'roster' ? snap.rosterEntries || [] : [];
        const sizeMap: Record<string, number> = {};
        if (roster.length > 0) {
          for (const r of roster) {
            const s = String(r.size || 'M').toUpperCase();
            sizeMap[s] = (sizeMap[s] || 0) + 1;
          }
        } else {
          Object.assign(sizeMap, snap.sizeQuantities || {});
        }

        const primaryLogo = Object.values(snap.slotLogos || {})[0] as
          | { url: string; name: string }
          | undefined;

        const customizationDetails = {
          logos: snap.slotLogos || {},
          nameStyle: schema.enableNameStyle ? snap.nameStyle : null,
          numberStyle: schema.enableNumberStyle ? snap.numberStyle : null,
          teamName: schema.enableTeamName ? snap.teamName : null,
        };

        const res = await fetch('/api/orders/catalog', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            designId: design.id,
            colorwayId: snap.selectedColorwayId || null,
            fabricId: snap.selectedFabricId || null,
            collarName: snap.selectedCollarName || null,
            sizeBreakdown: sizeMap,
            rosterEntries: roster,
            logoUrl: primaryLogo?.url || null,
            customizationDetails,
            customizationNotes: snap.customizationNotes || null,
            shippingAddress: snap.shipping,
          }),
        });
        const json = await safeJson(res);
        if (!res.ok) {
          throw new Error(json.error || 'Could not submit order request');
        }

        localStorage.removeItem(draftKey);
        if (activeDraftId) {
          fetch(`/api/drafts/${activeDraftId}`, { method: 'DELETE' }).catch(() => {});
        }

        setConfirmation({
          orderId: json.orderId,
          orderNumber: json.orderNumber,
          orderType: json.orderType,
          unitPrice: json.unitPrice,
          itemsTotal: json.itemsTotal,
          quantity: Object.values(sizeMap).reduce((a, b) => a + b, 0),
        });
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Submission failed');
      } finally {
        setSubmitting(false);
      }
    },
    [design.id, buildSnapshot, schema, draftKey, activeDraftId]
  );

  useEffect(() => {
    if (didRestoreRef.current) return;
    didRestoreRef.current = true;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      applySnapshot(saved);

      const shouldAuto =
        searchParams.get('autosubmit') === '1' &&
        saved.pendingAutoSubmit &&
        !autoSubmitTriggered.current;

      if (shouldAuto) {
        autoSubmitTriggered.current = true;
        const supabase = createClient();
        supabase.auth.getUser().then(({ data }) => {
          if (data.user && !data.user.is_anonymous) {
            submitOrderRequest(saved);
          }
        });
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  const handleSlotLogoUpload = async (slotName: string, file: File) => {
    setUploadingSlot(slotName);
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

      setSlotLogos((prev) => ({
        ...prev,
        [slotName]: { url: signJson.fileUrl, name: file.name },
      }));
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Logo upload failed');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleExcelRosterImport = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

      const pickCol = (normRow: Record<string, unknown>, candidates: string[]) => {
        for (const key of candidates) {
          if (normRow[key] !== undefined && String(normRow[key]).trim() !== '') {
            return String(normRow[key]).trim();
          }
        }
        return '';
      };

      const parsed: OrderRosterEntry[] = rows
        .map<OrderRosterEntry | null>((r) => {
          const norm: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(r)) {
            norm[k.trim().toLowerCase()] = v;
          }
          const name = pickCol(norm, ['name', 'player name', 'player_name', 'player', 'full name']);
          const num = pickCol(norm, [
            'number',
            'jersey number',
            'jersey #',
            'player number',
            'player_number',
            'no',
            'no.',
            '#',
          ]);
          const sizeRaw = pickCol(norm, ['size', 'garment size', 'shirt size']);
          const notes = pickCol(norm, ['notes', 'note', 'remarks']);
          if (!name && !num && !sizeRaw) return null;
          return {
            player_name: name || null,
            player_number: num || null,
            size: (sizeRaw || 'M').toUpperCase(),
            notes: notes || null,
          };
        })
        .filter((r): r is OrderRosterEntry => r !== null);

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
      setActiveTab('order');
      return;
    }

    if (!shipping.fullName || !shipping.phone || !shipping.street || !shipping.city || !shipping.country) {
      setErrorMsg('Please complete all required delivery address fields.');
      setActiveTab('order');
      return;
    }

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || user.is_anonymous) {
      saveLocalDraft(true);
      await fetch('/api/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftId: activeDraftId,
          designId: design.id,
          designSlug: design.slug,
          title: `${design.title} (${totalQty} pcs)`,
          draftData: buildSnapshot(),
        }),
      }).catch(() => {});
      const nextUrl = `/apparel/design/${design.slug}?autosubmit=1`;
      router.push(`/login?next=${encodeURIComponent(nextUrl)}`);
      return;
    }

    await submitOrderRequest();
  };

  const currentTabIndex = tabs.findIndex((t) => t.key === activeTab);
  const goPrevTab = () => {
    if (currentTabIndex > 0) setActiveTab(tabs[currentTabIndex - 1].key);
  };
  const goNextTab = () => {
    if (currentTabIndex < tabs.length - 1) setActiveTab(tabs[currentTabIndex + 1].key);
  };

  if (confirmation) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-10 space-y-6">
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
                className="inline-flex items-center gap-1.5 font-semibold text-[#1D1D1F] cursor-pointer"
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 bg-white">
      {fontsHref && <link rel="stylesheet" href={fontsHref} />}
      {/* Top Draft & Metadata Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-6 border-b border-[#E5E7EB]">
        <div className="text-xs text-[#6E6E73]">
          SKU: <span className="text-[#1D1D1F] font-medium">{design.sku}</span> • Production:{' '}
          {design.lead_time_min_days}–{design.lead_time_max_days} business days
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSaveServerDraft}
            disabled={savingDraft}
            className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#1D1D1F] hover:border-[#1D1D1F] inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            {savingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bookmark className="w-3.5 h-3.5" />}
            {draftSavedNotice ? 'Saved' : 'Save Draft'}
          </button>
          <button
            type="button"
            onClick={() => setDraftsModalOpen(true)}
            className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#1D1D1F] hover:border-[#1D1D1F] inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Saved ({savedDrafts.length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Sticky 2D Slider Viewer */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="relative aspect-[4/3] w-full rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] flex items-center justify-center p-6 overflow-hidden">
            <img src={activeImage} alt={design.title} className="w-full h-full object-contain" />
            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setOverridePreviewUrl(null);
                    setActiveImageIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
                  }}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 border border-[#E5E7EB] flex items-center justify-center text-[#1D1D1F] hover:bg-white transition cursor-pointer shadow-xs"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOverridePreviewUrl(null);
                    setActiveImageIndex((prev) => (prev + 1) % galleryImages.length);
                  }}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 border border-[#E5E7EB] flex items-center justify-center text-[#1D1D1F] hover:bg-white transition cursor-pointer shadow-xs"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {galleryImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setOverridePreviewUrl(null);
                    setActiveImageIndex(idx);
                  }}
                  className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#F5F5F7] border p-1.5 shrink-0 transition cursor-pointer ${
                    !overridePreviewUrl && activeImageIndex === idx
                      ? 'border-[#1D1D1F]'
                      : 'border-[#E5E7EB] hover:border-[#6E6E73]'
                  }`}
                >
                  <img src={img} alt={`View ${idx + 1}`} className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}

          {/* Live Price Summary Card on Desktop */}
          <div className="hidden lg:flex items-center justify-between rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] px-4 py-3 text-sm">
            <div>
              <div className="text-xs text-[#6E6E73]">
                {totalQty} pcs × ${unitPrice.toFixed(2)} {isSampleOrder ? '(Sample)' : ''}
              </div>
              <div className="font-semibold text-[#1D1D1F]">${itemsTotal.toFixed(2)} USD</div>
            </div>
            <span className="text-xs text-[#6E6E73]">No payment charged now</span>
          </div>
        </div>

        {/* Right: 4-Step Tabbed Customizer (Compact, Zero-Scroll Feel) */}
        <form onSubmit={handleFormSubmit} className="lg:col-span-7 space-y-5 relative z-10">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1D1D1F]">
              {design.title}
            </h1>
            {design.description && (
              <p className="mt-1.5 text-sm text-[#6E6E73] leading-relaxed">{design.description}</p>
            )}
          </div>

          {/* Step Tabs - Flush Horizontal Bar */}
          <div
            className="grid border border-[#E5E7EB] rounded-xl overflow-hidden bg-[#F5F5F7]"
            style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
          >
            {tabs.map((tab, idx) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`py-3 px-2 text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    idx > 0 ? 'border-l border-[#E5E7EB]' : ''
                  } ${
                    isActive
                      ? 'bg-[#1D1D1F] text-white'
                      : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EAEAEF]'
                  }`}
                >
                  {tab.icon}
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Panel Content */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5 space-y-3 lg:max-h-[500px] lg:overflow-y-auto">
            {/* TAB 1: STYLE, COLLAR, FABRIC & PRICING ACCORDIONS */}
            {activeTab === 'style' && (
              <div className="space-y-2.5">
                {design.colorways && design.colorways.length > 0 && (
                  <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenStyleSection(openStyleSection === 'colorway' ? null : 'colorway')
                      }
                      className={`w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer transition ${
                        openStyleSection === 'colorway'
                          ? 'bg-[#1D1D1F] text-white'
                          : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EAEAEF]'
                      }`}
                    >
                      <span className="text-sm font-medium">
                        Colorway{' '}
                        <span className="opacity-75 text-xs ml-1.5">
                          ({design.colorways.find((c) => c.id === selectedColorwayId)?.name})
                        </span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 transition ${
                          openStyleSection === 'colorway' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {openStyleSection === 'colorway' && (
                      <div className="p-4 bg-white flex flex-wrap gap-2">
                        {design.colorways.map((cw) => {
                          const selected = cw.id === selectedColorwayId;
                          return (
                            <button
                              key={cw.id}
                              type="button"
                              onClick={() => {
                                setSelectedColorwayId(cw.id);
                                setOverridePreviewUrl(cw.preview_image_url || null);
                              }}
                              className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition cursor-pointer ${
                                selected
                                  ? 'border-[#1D1D1F] bg-[#F5F5F7] text-[#1D1D1F] ring-1 ring-[#1D1D1F]'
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
                    )}
                  </div>
                )}

                {collarOptions.length > 0 && (
                  <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenStyleSection(openStyleSection === 'collar' ? null : 'collar')
                      }
                      className={`w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer transition ${
                        openStyleSection === 'collar'
                          ? 'bg-[#1D1D1F] text-white'
                          : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EAEAEF]'
                      }`}
                    >
                      <span className="text-sm font-medium">
                        Collar Type{' '}
                        <span className="opacity-75 text-xs ml-1.5">({selectedCollarName})</span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 transition ${
                          openStyleSection === 'collar' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {openStyleSection === 'collar' && (
                      <div className="p-4 bg-white flex flex-wrap gap-2">
                        {collarOptions.map((c) => {
                          const selected = c.name === selectedCollarName;
                          return (
                            <button
                              key={c.name}
                              type="button"
                              onClick={() => setSelectedCollarName(c.name)}
                              className={`px-3.5 py-2 rounded-lg border text-xs font-medium transition cursor-pointer ${
                                selected
                                  ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                                  : 'border-[#E5E7EB] bg-white text-[#1D1D1F] hover:border-[#1D1D1F]'
                              }`}
                            >
                              {c.name}
                              {Number(c.price_delta) > 0
                                ? ` (+$${Number(c.price_delta).toFixed(2)})`
                                : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {design.fabrics && design.fabrics.length > 0 && (
                  <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenStyleSection(openStyleSection === 'fabric' ? null : 'fabric')
                      }
                      className={`w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer transition ${
                        openStyleSection === 'fabric'
                          ? 'bg-[#1D1D1F] text-white'
                          : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EAEAEF]'
                      }`}
                    >
                      <span className="text-sm font-medium">
                        Fabric{' '}
                        <span className="opacity-75 text-xs ml-1.5">
                          ({activeFabricLink?.fabric?.name || 'Select'})
                        </span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 transition ${
                          openStyleSection === 'fabric' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {openStyleSection === 'fabric' && (
                      <div className="p-4 bg-white grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {design.fabrics.map((link) => {
                          const selected = link.fabric_id === selectedFabricId;
                          return (
                            <button
                              key={link.fabric_id}
                              type="button"
                              onClick={() => setSelectedFabricId(link.fabric_id)}
                              className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-start justify-between gap-2 ${
                                selected
                                  ? 'border-[#1D1D1F] bg-[#F5F5F7] ring-1 ring-[#1D1D1F]'
                                  : 'border-[#E5E7EB] bg-white hover:border-[#1D1D1F]'
                              }`}
                            >
                              <div>
                                <div className="text-sm font-medium text-[#1D1D1F]">
                                  {link.fabric?.name}
                                </div>
                                <div className="text-xs text-[#6E6E73] mt-0.5">
                                  {link.fabric?.gsm ? `${link.fabric.gsm} GSM` : 'Standard weight'}
                                  {Number(link.price_delta) !== 0 &&
                                    ` • ${Number(link.price_delta) > 0 ? '+' : ''}$${Number(
                                      link.price_delta
                                    ).toFixed(2)}/pc`}
                                </div>
                              </div>
                              {selected && <Check className="w-4 h-4 text-[#1D1D1F] shrink-0 mt-0.5" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {sortedTiers.length > 0 && (
                  <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenStyleSection(openStyleSection === 'pricing' ? null : 'pricing')
                      }
                      className={`w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer transition ${
                        openStyleSection === 'pricing'
                          ? 'bg-[#1D1D1F] text-white'
                          : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EAEAEF]'
                      }`}
                    >
                      <span className="text-sm font-medium">
                        Volume Pricing{' '}
                        <span className="opacity-75 text-xs ml-1.5">
                          ({totalQty} pcs • ${unitPrice.toFixed(2)}/pc)
                        </span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 transition ${
                          openStyleSection === 'pricing' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {openStyleSection === 'pricing' && (
                      <div className="p-4 bg-white space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
                          <label className="text-xs font-medium text-[#1D1D1F]">
                            Enter Quantity (pcs)
                          </label>
                          <div className="flex items-center gap-3">
                            <input
                              type="number"
                              min={1}
                              value={totalQty || ''}
                              onChange={(e) => {
                                const val = Math.max(1, Number(e.target.value) || 1);
                                handleSelectTier(val);
                              }}
                              className="w-24 px-3 py-1.5 text-sm font-medium text-center rounded-lg border border-[#E5E7EB] focus:outline-none focus:border-[#1D1D1F]"
                            />
                            <div className="text-xs text-[#6E6E73]">
                              Est.{' '}
                              <span className="font-semibold text-[#1D1D1F]">
                                ${itemsTotal.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5">
                          {sortedTiers.map((tier) => {
                            const isCurrent = activeTier?.id === tier.id && !isSampleOrder;
                            const label = tier.max_qty
                              ? `${tier.min_qty}–${tier.max_qty}`
                              : `${tier.min_qty}+`;
                            return (
                              <button
                                key={tier.id}
                                type="button"
                                onClick={() => handleSelectTier(tier.min_qty)}
                                className={`p-3 rounded-xl border text-center transition cursor-pointer ${
                                  isCurrent
                                    ? 'border-[#1D1D1F] bg-[#F5F5F7] ring-1 ring-[#1D1D1F]'
                                    : 'border-[#E5E7EB] bg-white hover:border-[#1D1D1F]'
                                }`}
                              >
                                <div className="text-xs text-[#6E6E73]">{label} pcs</div>
                                <div className="text-sm font-semibold text-[#1D1D1F] mt-0.5">
                                  ${Number(tier.unit_price).toFixed(2)}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: LOGOS ACCORDIONS */}
            {activeTab === 'logos' && showLogosTab && (
              <div className="space-y-2.5">
                <p className="text-xs text-[#6E6E73] pb-1">
                  Select a placement below to upload your artwork (PNG, JPG, SVG, PDF up to 5 MB).
                </p>
                {schema.logoSlots.map((slot) => {
                  const uploaded = slotLogos[slot];
                  const isUp = uploadingSlot === slot;
                  const isOpen = openLogoSlot === slot;
                  return (
                    <div key={slot} className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOpenLogoSlot(isOpen ? null : slot)}
                        className={`w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer transition ${
                          isOpen
                            ? 'bg-[#1D1D1F] text-white'
                            : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EAEAEF]'
                        }`}
                      >
                        <span className="text-sm font-medium truncate">
                          {slot}
                          {uploaded ? ` — ${uploaded.name}` : ''}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition ${isOpen ? 'rotate-180' : ''}`}
                        />
                      </button>
                      {isOpen && (
                        <div className="p-4 bg-white flex items-center justify-between gap-3">
                          <div className="text-xs text-[#6E6E73] truncate">
                            {uploaded ? `Uploaded: ${uploaded.name}` : 'No artwork uploaded yet'}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <label className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#1D1D1F] cursor-pointer hover:border-[#1D1D1F] inline-flex items-center gap-1.5">
                              {isUp ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Upload className="w-3.5 h-3.5" />
                              )}
                              {uploaded ? 'Replace File' : 'Choose File'}
                              <input
                                type="file"
                                accept="image/*,.pdf"
                                className="hidden"
                                onChange={(e) =>
                                  e.target.files?.[0] &&
                                  handleSlotLogoUpload(slot, e.target.files[0])
                                }
                              />
                            </label>
                            {uploaded && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSlotLogos((prev) => {
                                    const next = { ...prev };
                                    delete next[slot];
                                    return next;
                                  })
                                }
                                className="p-1.5 text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="mt-3 p-3.5 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] text-xs text-[#6E6E73] leading-relaxed">
                  <div className="font-semibold text-[#1D1D1F] underline mb-1">
                    Artwork &amp; Upload Policy
                  </div>
                  You confirm you own or have the legal right to use any artwork, logo, or text you upload. HR Sports is not responsible for copyright or intellectual property claims arising from content you submit — any such costs or legal expenses are your responsibility. Uploaded content must not be offensive, discriminatory, or defamatory. We reserve the right to decline any order on these grounds.
                </div>
              </div>
            )}

            {/* TAB 3: NAME, NUMBER & TEAM NAME ACCORDIONS */}
            {activeTab === 'personalize' && showPersonalizeTab && (
              <div className="space-y-3">
                <p className="text-xs text-[#6E6E73]">
                  Choose the font, color, and placement for player names, numbers, and team name.
                </p>

                {schema.enableNameStyle && (
                  <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenAccordion(openAccordion === 'name' ? null : 'name')}
                      className="w-full px-4 py-3.5 bg-[#F5F5F7] flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="text-sm font-semibold text-[#1D1D1F]">Name Style</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#6E6E73] transition ${
                          openAccordion === 'name' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {openAccordion === 'name' && (
                      <div className="p-4 space-y-4 bg-white">
                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-2">Style</div>
                          <div className="flex flex-wrap gap-2">
                            {['None', 'Straight', 'Arched'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setNameStyle({ ...nameStyle, style: st })}
                                className={`px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                                  nameStyle.style === st
                                    ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                                    : 'border-[#E5E7EB] text-[#1D1D1F]'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-2">Font Style</div>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {schema.allowedFonts.map((f) => (
                              <button
                                key={f}
                                type="button"
                                onClick={() => setNameStyle({ ...nameStyle, font: f })}
                                className={`px-2.5 py-2 rounded-lg border text-center cursor-pointer transition ${
                                  nameStyle.font === f
                                    ? 'border-[#1D1D1F] bg-[#F5F5F7] text-[#1D1D1F] ring-1 ring-[#1D1D1F]'
                                    : 'border-[#E5E7EB] text-[#6E6E73] hover:border-[#1D1D1F]'
                                }`}
                              >
                                <div
                                  className="text-base leading-tight text-[#1D1D1F]"
                                  style={{ fontFamily: `'${resolveGoogleFontName(f)}', sans-serif` }}
                                >
                                  PLAYER
                                </div>
                                <div className="text-[10px] mt-0.5 truncate">{f}</div>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-2">
                            Name Color: <span className="text-[#1D1D1F]">{nameStyle.color}</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {schema.allowedTextColors.map((c) => (
                              <button
                                key={c.name}
                                type="button"
                                title={c.name}
                                onClick={() => setNameStyle({ ...nameStyle, color: c.name })}
                                className={`w-8 h-8 rounded-lg border transition cursor-pointer ${
                                  nameStyle.color === c.name
                                    ? 'ring-2 ring-[#1D1D1F] ring-offset-1 border-[#1D1D1F]'
                                    : 'border-[#E5E7EB]'
                                }`}
                                style={{ backgroundColor: c.hex }}
                              />
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-1.5">
                            Name Position
                          </div>
                          <input
                            value={nameStyle.position}
                            onChange={(e) =>
                              setNameStyle({ ...nameStyle, position: e.target.value })
                            }
                            placeholder="e.g. Upper Back"
                            className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {schema.enableNumberStyle && (
                  <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenAccordion(openAccordion === 'number' ? null : 'number')
                      }
                      className="w-full px-4 py-3.5 bg-[#F5F5F7] flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="text-sm font-semibold text-[#1D1D1F]">Number Style</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#6E6E73] transition ${
                          openAccordion === 'number' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {openAccordion === 'number' && (
                      <div className="p-4 space-y-4 bg-white">
                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-2">Placement</div>
                          <div className="flex flex-wrap gap-2">
                            {['None', 'Back Only', 'Front & Back', 'Shorts + Back'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setNumberStyle({ ...numberStyle, style: st })}
                                className={`px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                                  numberStyle.style === st
                                    ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                                    : 'border-[#E5E7EB] text-[#1D1D1F]'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-2">Font Style</div>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {schema.allowedFonts.map((f) => (
                              <button
                                key={f}
                                type="button"
                                onClick={() => setNumberStyle({ ...numberStyle, font: f })}
                                className={`px-2.5 py-2 rounded-lg border text-center cursor-pointer transition ${
                                  numberStyle.font === f
                                    ? 'border-[#1D1D1F] bg-[#F5F5F7] text-[#1D1D1F] ring-1 ring-[#1D1D1F]'
                                    : 'border-[#E5E7EB] text-[#6E6E73] hover:border-[#1D1D1F]'
                                }`}
                              >
                                <div
                                  className="text-base leading-tight text-[#1D1D1F]"
                                  style={{ fontFamily: `'${resolveGoogleFontName(f)}', sans-serif` }}
                                >
                                  10
                                </div>
                                <div className="text-[10px] mt-0.5 truncate">{f}</div>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-2">
                            Number Color: <span className="text-[#1D1D1F]">{numberStyle.color}</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {schema.allowedTextColors.map((c) => (
                              <button
                                key={c.name}
                                type="button"
                                title={c.name}
                                onClick={() => setNumberStyle({ ...numberStyle, color: c.name })}
                                className={`w-8 h-8 rounded-lg border transition cursor-pointer ${
                                  numberStyle.color === c.name
                                    ? 'ring-2 ring-[#1D1D1F] ring-offset-1 border-[#1D1D1F]'
                                    : 'border-[#E5E7EB]'
                                }`}
                                style={{ backgroundColor: c.hex }}
                              />
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-1.5">
                            Number Position
                          </div>
                          <input
                            value={numberStyle.position}
                            onChange={(e) =>
                              setNumberStyle({ ...numberStyle, position: e.target.value })
                            }
                            placeholder="e.g. Center Back"
                            className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {schema.enableTeamName && (
                  <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenAccordion(openAccordion === 'team' ? null : 'team')}
                      className="w-full px-4 py-3.5 bg-[#F5F5F7] flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="text-sm font-semibold text-[#1D1D1F]">Team Name</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#6E6E73] transition ${
                          openAccordion === 'team' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {openAccordion === 'team' && (
                      <div className="p-4 space-y-4 bg-white">
                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-1.5">
                            Team Name Text
                          </div>
                          <input
                            value={teamName.text}
                            onChange={(e) => setTeamName({ ...teamName, text: e.target.value })}
                            placeholder="e.g. LAHORE LIONS"
                            className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                          />
                        </div>

                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-2">Font Style</div>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {schema.allowedFonts.map((f) => (
                              <button
                                key={f}
                                type="button"
                                onClick={() => setTeamName({ ...teamName, font: f })}
                                className={`px-2.5 py-2 rounded-lg border text-center cursor-pointer transition ${
                                  teamName.font === f
                                    ? 'border-[#1D1D1F] bg-[#F5F5F7] text-[#1D1D1F] ring-1 ring-[#1D1D1F]'
                                    : 'border-[#E5E7EB] text-[#6E6E73] hover:border-[#1D1D1F]'
                                }`}
                              >
                                <div
                                  className="text-base leading-tight text-[#1D1D1F]"
                                  style={{ fontFamily: `'${resolveGoogleFontName(f)}', sans-serif` }}
                                >
                                  TEAM
                                </div>
                                <div className="text-[10px] mt-0.5 truncate">{f}</div>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-2">
                            Team Name Color:{' '}
                            <span className="text-[#1D1D1F]">{teamName.color}</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {schema.allowedTextColors.map((c) => (
                              <button
                                key={c.name}
                                type="button"
                                title={c.name}
                                onClick={() => setTeamName({ ...teamName, color: c.name })}
                                className={`w-8 h-8 rounded-lg border transition cursor-pointer ${
                                  teamName.color === c.name
                                    ? 'ring-2 ring-[#1D1D1F] ring-offset-1 border-[#1D1D1F]'
                                    : 'border-[#E5E7EB]'
                                }`}
                                style={{ backgroundColor: c.hex }}
                              />
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-medium text-[#6E6E73] mb-1.5">
                            Team Name Position
                          </div>
                          <input
                            value={teamName.position}
                            onChange={(e) => setTeamName({ ...teamName, position: e.target.value })}
                            placeholder="e.g. Center Chest"
                            className="w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: SIZES / ROSTER, DELIVERY & SUBMIT */}
            {activeTab === 'order' && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInputMode('sizes')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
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
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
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
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D1D1F] hover:underline cursor-pointer"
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
                            className="w-full px-2 py-2 text-center text-base sm:text-sm rounded-lg border border-[#E5E7EB] text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setRosterEntries((prev) => [
                              ...prev,
                              { player_name: '', player_number: '', size: 'M' },
                            ])
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D1D1F] hover:underline cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Player
                        </button>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              const ws = XLSX.utils.json_to_sheet([
                                { Name: 'Ali Khan', Number: '10', Size: 'M', Notes: '' },
                                { Name: 'Zain Ahmed', Number: '7', Size: 'L', Notes: '' },
                              ]);
                              const wb = XLSX.utils.book_new();
                              XLSX.utils.book_append_sheet(wb, ws, 'Roster');
                              XLSX.writeFile(wb, `${design.sku || 'roster'}-template.xlsx`);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#1D1D1F] hover:underline cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" /> Download Template
                          </button>
                          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E6E73] cursor-pointer hover:text-[#1D1D1F]">
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            Upload Excel / CSV
                            <input
                              type="file"
                              accept=".xlsx,.xls,.csv"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleExcelRosterImport(f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                        <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-[#F5F5F7] border-b border-[#E5E7EB] text-[11px] font-medium uppercase tracking-wider text-[#6E6E73]">
                          <div className="col-span-5">Player Name</div>
                          <div className="col-span-3">Jersey #</div>
                          <div className="col-span-3">Size</div>
                          <div className="col-span-1 text-right"> </div>
                        </div>
                        <div className="divide-y divide-[#E5E7EB] max-h-56 overflow-y-auto bg-white">
                          {rosterEntries.map((row, idx) => (
                            <div key={idx} className="grid grid-cols-12 gap-2 px-3 py-2 items-center">
                              <input
                                value={row.player_name || ''}
                                onChange={(e) =>
                                  setRosterEntries((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, player_name: e.target.value } : r
                                    )
                                  )
                                }
                                placeholder="Name"
                                className="col-span-5 px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-[#E5E7EB]"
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
                                className="col-span-3 px-2.5 py-1.5 text-base sm:text-xs rounded-lg border border-[#E5E7EB]"
                              />
                              <select
                                value={row.size}
                                onChange={(e) =>
                                  setRosterEntries((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, size: e.target.value } : r
                                    )
                                  )
                                }
                                className="col-span-3 px-2 py-1.5 text-base sm:text-xs rounded-lg border border-[#E5E7EB] bg-white"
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
                                className="col-span-1 text-[#6E6E73] hover:text-[#1D1D1F] justify-self-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {rosterEntries.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6E73]">
                          <span>Total: {totalQty} pcs</span>
                          <span>•</span>
                          {Object.entries(effectiveSizes)
                            .filter(([, count]) => count > 0)
                            .map(([sz, count]) => (
                              <span
                                key={sz}
                                className="px-2 py-0.5 rounded bg-[#F5F5F7] border border-[#E5E7EB] text-[#1D1D1F]"
                              >
                                {sz}: {count}
                              </span>
                            ))}
                        </div>
                      )}
                    </div>
                  )}

                  {isSampleOrder && (
                    <div className="rounded-lg bg-[#F5F5F7] border border-[#E5E7EB] px-3.5 py-2.5 text-xs text-[#1D1D1F]">
                      Below {design.moq} pieces this is a sample order (50% advance, 50% after packing and shipping label verification).
                    </div>
                  )}
                </div>

                {design.allow_color_custom && (
                  <div className="space-y-1.5 border-t border-[#E5E7EB] pt-4">
                    <div className="text-xs font-medium uppercase tracking-wider text-[#6E6E73]">
                      Additional Notes (Optional)
                    </div>
                    <textarea
                      rows={2}
                      value={customizationNotes}
                      onChange={(e) => setCustomizationNotes(e.target.value)}
                      placeholder="Any special stitching, packaging, or colorway notes..."
                      className="w-full px-3.5 py-2 text-base sm:text-sm rounded-lg border border-[#E5E7EB] text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]"
                    />
                  </div>
                )}

                <div className="space-y-3 border-t border-[#E5E7EB] pt-4">
                  <div className="text-xs font-medium uppercase tracking-wider text-[#6E6E73]">
                    Delivery Details
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      required
                      value={shipping.fullName}
                      onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                      placeholder="Full Name *"
                      className="px-3.5 py-2.5 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                    />
                    <input
                      value={shipping.company}
                      onChange={(e) => setShipping({ ...shipping, company: e.target.value })}
                      placeholder="Club / Company Name"
                      className="px-3.5 py-2.5 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                    />
                    <input
                      required
                      value={shipping.phone}
                      onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                      placeholder="Phone / WhatsApp *"
                      className="px-3.5 py-2.5 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                    />
                    <input
                      required
                      value={shipping.country}
                      onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                      placeholder="Country *"
                      className="px-3.5 py-2.5 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                    />
                    <input
                      required
                      value={shipping.street}
                      onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                      placeholder="Street Address *"
                      className="sm:col-span-2 px-3.5 py-2.5 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                    />
                    <input
                      required
                      value={shipping.city}
                      onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                      placeholder="City *"
                      className="px-3.5 py-2.5 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                    />
                    <input
                      value={shipping.postalCode}
                      onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                      placeholder="Postal / ZIP Code"
                      className="px-3.5 py-2.5 text-base sm:text-sm rounded-lg border border-[#E5E7EB]"
                    />
                  </div>
                </div>

                {/* Summary & Submit */}
                <div className="rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] p-4 space-y-3">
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
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl bg-[#1D1D1F] hover:bg-black text-white text-sm font-medium transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Submit Order Request
                  </button>
                  <p className="text-[11px] text-center text-[#6E6E73]">
                    No payment is charged now. Our factory confirms material availability before production begins.
                  </p>
                </div>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-[#F5F5F7] border border-[#1D1D1F] text-xs text-[#1D1D1F]">
              {errorMsg}
            </div>
          )}

          {/* Bottom Step Navigation */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={goPrevTab}
              disabled={currentTabIndex <= 0}
              className="px-4 py-2.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-[#1D1D1F] hover:border-[#1D1D1F] disabled:opacity-40 cursor-pointer"
            >
              Back
            </button>
            <div className="text-xs text-[#6E6E73] lg:hidden">
              {totalQty} pcs • <span className="font-semibold text-[#1D1D1F]">${itemsTotal.toFixed(2)}</span>
            </div>
            {currentTabIndex < tabs.length - 1 && (
              <button
                type="button"
                onClick={goNextTab}
                className="px-5 py-2.5 rounded-lg bg-[#1D1D1F] hover:bg-black text-white text-xs font-medium cursor-pointer"
              >
                Next
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Saved Drafts Modal */}
      {draftsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-lg max-h-[80vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h2 className="text-base font-semibold text-[#1D1D1F]">Saved Design Drafts</h2>
              <button
                type="button"
                onClick={() => setDraftsModalOpen(false)}
                className="p-1 text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {savedDrafts.length === 0 ? (
              <p className="text-sm text-[#6E6E73] py-6 text-center">
                No saved drafts yet. Click &quot;Save Draft&quot; anytime to keep your progress—even if you turn off your computer.
              </p>
            ) : (
              <div className="space-y-2.5">
                {savedDrafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="p-3.5 rounded-xl border border-[#E5E7EB] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1D1D1F] truncate">
                        {draft.title}
                      </div>
                      <div className="text-xs text-[#6E6E73]">
                        Saved {new Date(draft.updated_at).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          applySnapshot(draft.draft_data);
                          setActiveDraftId(draft.id);
                          setDraftsModalOpen(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#1D1D1F] text-white text-xs font-medium cursor-pointer"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(draft.id)}
                        className="p-1.5 text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <SizeChartModal isOpen={sizeChartOpen} onClose={() => setSizeChartOpen(false)} />
    </div>
  );
}
