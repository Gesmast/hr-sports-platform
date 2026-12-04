'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Search,
  Upload,
  Trash2,
  Edit3,
  Layers,
  Tag,
  X,
  Check,
  Loader2,
  Image as ImageIcon,
  GripVertical,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import type {
  CatalogDesign,
  CatalogDesignStatus,
  CollarOption,
  CustomizationSchema,
  FabricOption,
  TextColorOption,
} from '@/lib/catalog-types';
import { OPEN_SOURCE_GOOGLE_FONTS, buildGoogleFontsHref } from '@/lib/catalog-fonts';

const CATEGORY_OPTIONS = [
  { value: 'custom-sportswear', label: 'Custom Sportswear' },
  { value: 'uniforms', label: 'Uniforms' },
  { value: 'merch', label: 'Merch & Accessories' },
];

const SUBCATEGORY_SUGGESTIONS: Record<string, string[]> = {
  'custom-sportswear': ['cricket', 'football', 'basketball', 'gym-activewear', 'hockey'],
  uniforms: ['corporate', 'school', 'hospitality', 'industrial'],
  merch: ['caps', 'bags', 'towels', 'scarves'],
};

const PRESET_COLORS = [
  { name: 'Black', hex: '#111827' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Royal Blue', hex: '#1E40AF' },
  { name: 'Navy', hex: '#0F172A' },
  { name: 'Crimson', hex: '#DC2626' },
  { name: 'Forest Green', hex: '#166534' },
  { name: 'Gold', hex: '#F59E0B' },
  { name: 'Slate', hex: '#475569' },
];

const COLLAR_PRESETS = [
  'Crew Neck',
  'V-Neck',
  'Polo Collar',
  'Mandarin Collar',
  'Quarter-Zip',
  'Henley',
];

const FONT_PRESETS = OPEN_SOURCE_GOOGLE_FONTS.map((f) => f.name);

const DEFAULT_CUSTOMIZATION_SCHEMA: CustomizationSchema = {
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

interface TierDraft {
  min_qty: number;
  max_qty: string;
  unit_price: number;
}

interface ColorwayDraft {
  name: string;
  hex_primary: string;
  hex_secondary: string;
  preview_image_url: string;
}

interface FabricLinkDraft {
  fabric_id: string;
  price_delta: number;
  is_default: boolean;
}

export default function CatalogManagerPage() {
  const [activeTab, setActiveTab] = useState<'designs' | 'fabrics'>('designs');
  const [designs, setDesigns] = useState<CatalogDesign[]>([]);
  const [fabrics, setFabrics] = useState<FabricOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Design modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Basic fields
  const [title, setTitle] = useState('');
  const [sku, setSku] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('custom-sportswear');
  const [subcategory, setSubcategory] = useState('cricket');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');

  // Unified ordered media array (index 0 = primary/front, index 1 = back, index 2+ = detail)
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');

  const [moq, setMoq] = useState(15);
  const [samplePrice, setSamplePrice] = useState('');
  const [leadMin, setLeadMin] = useState(10);
  const [leadMax, setLeadMax] = useState(14);
  const [allowLogo, setAllowLogo] = useState(true);
  const [allowRoster, setAllowRoster] = useState(true);
  const [allowColorCustom, setAllowColorCustom] = useState(true);
  const [status, setStatus] = useState<CatalogDesignStatus>('draft');

  const [tiers, setTiers] = useState<TierDraft[]>([
    { min_qty: 15, max_qty: '49', unit_price: 22 },
    { min_qty: 50, max_qty: '149', unit_price: 18.5 },
    { min_qty: 150, max_qty: '', unit_price: 15 },
  ]);
  const [colorways, setColorways] = useState<ColorwayDraft[]>([
    { name: 'Midnight Slate', hex_primary: '#1D1D1F', hex_secondary: '#FFFFFF', preview_image_url: '' },
  ]);
  const [collarOptions, setCollarOptions] = useState<CollarOption[]>([
    { name: 'Crew Neck', price_delta: 0 },
    { name: 'V-Neck', price_delta: 0 },
  ]);
  const [newCollarName, setNewCollarName] = useState('');
  const [selectedFabrics, setSelectedFabrics] = useState<FabricLinkDraft[]>([]);

  // Inline fabric creator inside design modal
  const [showInlineFabric, setShowInlineFabric] = useState(false);
  const [inlineFabName, setInlineFabName] = useState('');
  const [inlineFabGsm, setInlineFabGsm] = useState('');
  const [inlineFabComp, setInlineFabComp] = useState('');
  const [savingInlineFab, setSavingInlineFab] = useState(false);

  // Customization schema
  const [customSchema, setCustomSchema] = useState<CustomizationSchema>(DEFAULT_CUSTOMIZATION_SCHEMA);
  const [newLogoSlot, setNewLogoSlot] = useState('');
  const [newFontName, setNewFontName] = useState('');
  const [newTextColorName, setNewTextColorName] = useState('');
  const [newTextColorHex, setNewTextColorHex] = useState('#1E40AF');

  // Fabrics Library tab state
  const [fabricName, setFabricName] = useState('');
  const [fabricGsm, setFabricGsm] = useState('');
  const [fabricComposition, setFabricComposition] = useState('');
  const [fabricNotes, setFabricNotes] = useState('');
  const [savingFabric, setSavingFabric] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (search.trim()) params.set('q', search.trim());

      const [catRes, fabRes] = await Promise.all([
        fetch(`/api/admin/catalog?${params.toString()}`),
        fetch('/api/admin/fabrics'),
      ]);
      const catJson = await catRes.json();
      const fabJson = await fabRes.json();

      setDesigns(catJson.designs || []);
      setFabrics(fabJson.fabrics || []);
    } catch (err) {
      console.error('Failed to load catalog:', err);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingId(null);
    setErrorMsg(null);
    setTitle('');
    setSku('');
    setSlug('');
    setCategory('custom-sportswear');
    setSubcategory('cricket');
    setShortDescription('');
    setDescription('');
    setMediaUrls([]);
    setImageUrlInput('');
    setMoq(15);
    setSamplePrice('');
    setLeadMin(10);
    setLeadMax(14);
    setAllowLogo(true);
    setAllowRoster(true);
    setAllowColorCustom(true);
    setStatus('draft');
    setTiers([
      { min_qty: 15, max_qty: '49', unit_price: 22 },
      { min_qty: 50, max_qty: '149', unit_price: 18.5 },
      { min_qty: 150, max_qty: '', unit_price: 15 },
    ]);
    setColorways([
      { name: 'Midnight Slate', hex_primary: '#1D1D1F', hex_secondary: '#FFFFFF', preview_image_url: '' },
    ]);
    setCollarOptions([
      { name: 'Crew Neck', price_delta: 0 },
      { name: 'V-Neck', price_delta: 0 },
    ]);
    setSelectedFabrics(
      fabrics.slice(0, 2).map((f, idx) => ({
        fabric_id: f.id,
        price_delta: 0,
        is_default: idx === 0,
      }))
    );
    setCustomSchema(DEFAULT_CUSTOMIZATION_SCHEMA);
    setShowInlineFabric(false);
    setModalOpen(true);
  };

  const openEditModal = (d: CatalogDesign) => {
    setEditingId(d.id);
    setErrorMsg(null);
    setTitle(d.title);
    setSku(d.sku);
    setSlug(d.slug);
    setCategory(d.category);
    setSubcategory(d.subcategory);
    setShortDescription(d.short_description || '');
    setDescription(d.description || '');

    const orderedMedia: string[] = [];
    if (d.front_image_url) orderedMedia.push(d.front_image_url);
    if (d.back_image_url && !orderedMedia.includes(d.back_image_url)) {
      orderedMedia.push(d.back_image_url);
    }
    for (const u of d.detail_image_urls || []) {
      if (u && !orderedMedia.includes(u)) orderedMedia.push(u);
    }
    setMediaUrls(orderedMedia);
    setImageUrlInput('');

    setMoq(d.moq);
    setSamplePrice(d.sample_price !== null && d.sample_price !== undefined ? String(d.sample_price) : '');
    setLeadMin(d.lead_time_min_days);
    setLeadMax(d.lead_time_max_days);
    setAllowLogo(d.allow_logo_upload);
    setAllowRoster(d.allow_roster_input);
    setAllowColorCustom(d.allow_color_custom);
    setStatus(d.status);
    setTiers(
      (d.tiers || []).length > 0
        ? (d.tiers || []).map((t) => ({
            min_qty: t.min_qty,
            max_qty: t.max_qty ? String(t.max_qty) : '',
            unit_price: Number(t.unit_price),
          }))
        : [{ min_qty: d.moq || 15, max_qty: '', unit_price: 20 }]
    );
    setColorways(
      (d.colorways || []).length > 0
        ? (d.colorways || []).map((c) => ({
            name: c.name,
            hex_primary: c.hex_primary,
            hex_secondary: c.hex_secondary || '',
            preview_image_url: c.preview_image_url || '',
          }))
        : []
    );
    setCollarOptions(Array.isArray(d.collar_options) ? d.collar_options : []);
    setSelectedFabrics(
      (d.fabrics || []).map((f) => ({
        fabric_id: f.fabric_id,
        price_delta: Number(f.price_delta || 0),
        is_default: Boolean(f.is_default),
      }))
    );
    setCustomSchema({
      ...DEFAULT_CUSTOMIZATION_SCHEMA,
      ...(d.customization_schema || {}),
    });
    setShowInlineFabric(false);
    setModalOpen(true);
  };

  const handleMediaFilesUpload = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;
    setUploadingMedia(true);
    setErrorMsg(null);
    try {
      const uploaded: string[] = [];
      for (const file of fileArray) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('sku', sku || 'design');
        const res = await fetch('/api/admin/catalog/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Failed to upload ${file.name}`);
        uploaded.push(data.url);
      }
      setMediaUrls((prev) => [...prev, ...uploaded]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingMedia(false);
    }
  };

  const reorderMedia = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= mediaUrls.length || fromIdx === toIdx) return;
    setMediaUrls((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleInlineCreateFabric = async () => {
    if (!inlineFabName.trim()) return;
    setSavingInlineFab(true);
    try {
      const res = await fetch('/api/admin/fabrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: inlineFabName.trim(),
          gsm: inlineFabGsm ? Number(inlineFabGsm) : null,
          composition: inlineFabComp.trim() || null,
          is_active: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create fabric');
      const created: FabricOption = json.fabric;
      setFabrics((prev) => [...prev, created]);
      setSelectedFabrics((prev) => [
        ...prev,
        { fabric_id: created.id, price_delta: 0, is_default: prev.length === 0 },
      ]);
      setInlineFabName('');
      setInlineFabGsm('');
      setInlineFabComp('');
      setShowInlineFabric(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Fabric creation failed');
    } finally {
      setSavingInlineFab(false);
    }
  };

  const handleSaveDesign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mediaUrls.length === 0) {
      setErrorMsg('Please upload or add at least 1 design image.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        title,
        sku,
        slug: slug || undefined,
        category,
        subcategory,
        short_description: shortDescription || null,
        description: description || null,
        front_image_url: mediaUrls[0],
        back_image_url: mediaUrls[1] || null,
        detail_image_urls: mediaUrls.slice(2),
        moq: Number(moq),
        sample_price: samplePrice === '' ? null : Number(samplePrice),
        lead_time_min_days: Number(leadMin),
        lead_time_max_days: Number(leadMax),
        allow_logo_upload: allowLogo,
        allow_roster_input: allowRoster,
        allow_color_custom: allowColorCustom,
        collar_options: collarOptions,
        customization_schema: customSchema,
        status,
        tiers: tiers.map((t) => ({
          min_qty: Number(t.min_qty),
          max_qty: t.max_qty === '' ? null : Number(t.max_qty),
          unit_price: Number(t.unit_price),
        })),
        colorways: colorways
          .filter((c) => c.name.trim())
          .map((c) => ({
            name: c.name.trim(),
            hex_primary: c.hex_primary,
            hex_secondary: c.hex_secondary || null,
            preview_image_url: c.preview_image_url || null,
          })),
        fabrics: selectedFabrics,
      };

      const url = editingId ? `/api/admin/catalog/${editingId}` : '/api/admin/catalog';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save design');

      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (id: string, nextStatus: CatalogDesignStatus) => {
    await fetch(`/api/admin/catalog/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadData();
  };

  const handleAddFabric = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fabricName.trim()) return;
    setSavingFabric(true);
    try {
      const res = await fetch('/api/admin/fabrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fabricName.trim(),
          gsm: fabricGsm ? Number(fabricGsm) : null,
          composition: fabricComposition.trim() || null,
          finish_notes: fabricNotes.trim() || null,
          is_active: true,
        }),
      });
      if (res.ok) {
        setFabricName('');
        setFabricGsm('');
        setFabricComposition('');
        setFabricNotes('');
        await loadData();
      }
    } finally {
      setSavingFabric(false);
    }
  };

  const toggleFabricActive = async (f: FabricOption) => {
    await fetch('/api/admin/fabrics', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: f.id, is_active: !f.is_active }),
    });
    await loadData();
  };

  const toggleDesignFabric = (fabricId: string) => {
    setSelectedFabrics((prev) => {
      const exists = prev.find((f) => f.fabric_id === fabricId);
      if (exists) {
        const next = prev.filter((f) => f.fabric_id !== fabricId);
        if (exists.is_default && next.length > 0) {
          next[0] = { ...next[0], is_default: true };
        }
        return next;
      }
      return [...prev, { fabric_id: fabricId, price_delta: 0, is_default: prev.length === 0 }];
    });
  };

  const lowestPrice = (d: CatalogDesign) => {
    if (!d.tiers || d.tiers.length === 0) return null;
    return Math.min(...d.tiers.map((t) => Number(t.unit_price)));
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Apparel Catalog Manager
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Publish pre-made 2D designs to storefront category pages and manage fabrics, collars, and options.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('designs')}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition ${
              activeTab === 'designs'
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800'
            }`}
          >
            <Layers className="w-4 h-4 inline mr-1.5" />
            2D Designs ({designs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('fabrics')}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition ${
              activeTab === 'fabrics'
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800'
            }`}
          >
            <Tag className="w-4 h-4 inline mr-1.5" />
            Fabrics Library ({fabrics.length})
          </button>
        </div>
      </div>

      {activeTab === 'designs' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by title, SKU, subcategory..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="all">All Categories</option>
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add 2D Design
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading catalog...
              </div>
            ) : designs.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <p className="text-sm text-slate-500">No 2D designs found yet.</p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium"
                >
                  Create your first 2D design
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3 font-medium">Design</th>
                      <th className="px-4 py-3 font-medium">Category</th>
                      <th className="px-4 py-3 font-medium">From Price</th>
                      <th className="px-4 py-3 font-medium">MOQ / Lead</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {designs.map((d) => {
                      const from = lowestPrice(d);
                      return (
                        <tr key={d.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-lg bg-[#F5F5F7] border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                                {d.front_image_url ? (
                                  <img
                                    src={d.front_image_url}
                                    alt={d.title}
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <ImageIcon className="w-4 h-4 text-slate-400" />
                                )}
                              </div>
                              <div>
                                <div className="font-medium text-slate-900 dark:text-white">
                                  {d.title}
                                </div>
                                <div className="text-xs text-slate-500">SKU: {d.sku}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            <div>{d.category}</div>
                            <div className="text-xs text-slate-400">{d.subcategory}</div>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                            {from !== null ? `$${from.toFixed(2)}` : '—'}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            <div>{d.moq} pcs</div>
                            <div className="text-xs text-slate-400">
                              {d.lead_time_min_days}–{d.lead_time_max_days} days
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={d.status}
                              onChange={(e) =>
                                handleQuickStatus(d.id, e.target.value as CatalogDesignStatus)
                              }
                              className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            >
                              <option value="draft">Draft</option>
                              <option value="active">Active</option>
                              <option value="archived">Archived</option>
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openEditModal(d)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleAddFabric}
            className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4 h-fit"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Add New Fabric</h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Fabric Name *</label>
              <input
                required
                value={fabricName}
                onChange={(e) => setFabricName(e.target.value)}
                placeholder="e.g. AeroVent Micro-Mesh"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">GSM Weight</label>
              <input
                type="number"
                value={fabricGsm}
                onChange={(e) => setFabricGsm(e.target.value)}
                placeholder="165"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Composition</label>
              <input
                value={fabricComposition}
                onChange={(e) => setFabricComposition(e.target.value)}
                placeholder="100% Polyester"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Notes</label>
              <textarea
                rows={2}
                value={fabricNotes}
                onChange={(e) => setFabricNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <button
              type="submit"
              disabled={savingFabric}
              className="w-full py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
            >
              {savingFabric ? 'Saving...' : 'Add Fabric'}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-medium">Fabric</th>
                  <th className="px-4 py-3 font-medium">GSM</th>
                  <th className="px-4 py-3 font-medium">Composition</th>
                  <th className="px-4 py-3 font-medium text-right">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {fabrics.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-white">{f.name}</div>
                      {f.finish_notes && (
                        <div className="text-xs text-slate-500 line-clamp-1">{f.finish_notes}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{f.gsm ? `${f.gsm} GSM` : '—'}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs">{f.composition || '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleFabricActive(f)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                          f.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {f.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit 2D Design Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white dark:bg-slate-900 px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between z-10">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {editingId ? 'Edit 2D Design' : 'Add New 2D Design'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDesign} className="p-6 space-y-6">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  {errorMsg}
                </div>
              )}

              {/* Basic Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Design Title *</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Pro Matchday Cricket Jersey"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">SKU *</label>
                  <input
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value.toUpperCase())}
                    placeholder="e.g. CRK-001"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      const firstSub = SUBCATEGORY_SUGGESTIONS[e.target.value]?.[0];
                      if (firstSub) setSubcategory(firstSub);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Subcategory *</label>
                  <input
                    required
                    list="subcategory-list"
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <datalist id="subcategory-list">
                    {(SUBCATEGORY_SUGGESTIONS[category] || []).map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Short Summary (for cards)
                  </label>
                  <input
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    placeholder="Sublimated matchday cut with breathable side panels"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* Shopify-style Media Dropper & Drag-to-Reorder Slider */}
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Media (Drop & Drag to Reorder)
                    </h3>
                    <p className="text-xs text-slate-500">
                      1st image is Primary (Front), 2nd is Back, others appear in the slider.
                    </p>
                  </div>
                </div>

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files?.length) {
                      handleMediaFilesUpload(e.dataTransfer.files);
                    }
                  }}
                  className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-900 transition"
                >
                  <label className="cursor-pointer inline-flex flex-col items-center gap-2">
                    {uploadingMedia ? (
                      <Loader2 className="w-6 h-6 animate-spin text-slate-600" />
                    ) : (
                      <Upload className="w-6 h-6 text-slate-500" />
                    )}
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {uploadingMedia ? 'Uploading images...' : 'Drop 2D mockup images here or click to upload'}
                    </span>
                    <span className="text-xs text-slate-400">PNG, JPG, WebP, SVG (multiple allowed)</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files && handleMediaFilesUpload(e.target.files)}
                    />
                  </label>
                </div>

                {/* Add by URL helper */}
                <div className="flex gap-2">
                  <input
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste an image URL (/api/storage/r2?key=... or https://...)"
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!imageUrlInput.trim()) return;
                      setMediaUrls((prev) => [...prev, imageUrlInput.trim()]);
                      setImageUrlInput('');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                  >
                    Add URL
                  </button>
                </div>

                {/* Draggable Image Grid */}
                {mediaUrls.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    {mediaUrls.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        draggable
                        onDragStart={() => setDragIndex(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragIndex !== null) {
                            reorderMedia(dragIndex, idx);
                            setDragIndex(null);
                          }
                        }}
                        className="group relative rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F5F7] p-2 cursor-move"
                      >
                        <div className="aspect-square rounded-lg overflow-hidden bg-white flex items-center justify-center">
                          <img src={url} alt={`Media ${idx + 1}`} className="w-full h-full object-contain" />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <GripVertical className="w-3 h-3 text-slate-400" />
                            {idx === 0 ? 'Primary' : idx === 1 ? 'Back' : `#${idx + 1}`}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => reorderMedia(idx, idx - 1)}
                              disabled={idx === 0}
                              className="p-0.5 hover:text-slate-900 disabled:opacity-30"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => reorderMedia(idx, idx + 1)}
                              disabled={idx === mediaUrls.length - 1}
                              className="p-0.5 hover:text-slate-900 disabled:opacity-30"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setMediaUrls((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-0.5 text-red-500 hover:text-red-700"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* MOQ, Sample Price & Lead Time */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">MOQ (pcs)</label>
                  <input
                    type="number"
                    min={1}
                    value={moq}
                    onChange={(e) => setMoq(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Sample Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={samplePrice}
                    onChange={(e) => setSamplePrice(e.target.value)}
                    placeholder="First tier if blank"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Lead Min (days)</label>
                  <input
                    type="number"
                    min={1}
                    value={leadMin}
                    onChange={(e) => setLeadMin(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Lead Max (days)</label>
                  <input
                    type="number"
                    min={1}
                    value={leadMax}
                    onChange={(e) => setLeadMax(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* Price Tiers */}
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Volume Price Tiers (USD)</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setTiers((prev) => [...prev, { min_qty: 100, max_qty: '', unit_price: 14 }])
                    }
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    + Add Tier
                  </button>
                </div>
                <div className="space-y-2">
                  {tiers.map((tier, idx) => (
                    <div key={idx} className="grid grid-cols-4 gap-2 items-center">
                      <input
                        type="number"
                        value={tier.min_qty}
                        onChange={(e) =>
                          setTiers((prev) =>
                            prev.map((t, i) => (i === idx ? { ...t, min_qty: Number(e.target.value) } : t))
                          )
                        }
                        placeholder="Min Qty"
                        className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      <input
                        type="number"
                        value={tier.max_qty}
                        onChange={(e) =>
                          setTiers((prev) =>
                            prev.map((t, i) => (i === idx ? { ...t, max_qty: e.target.value } : t))
                          )
                        }
                        placeholder="Max Qty (blank = +)"
                        className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={tier.unit_price}
                        onChange={(e) =>
                          setTiers((prev) =>
                            prev.map((t, i) => (i === idx ? { ...t, unit_price: Number(e.target.value) } : t))
                          )
                        }
                        placeholder="Unit $"
                        className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() => setTiers((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-xs text-red-500 hover:underline justify-self-start px-2"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Shopify-style Colorways with Presets & Color Picker */}
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Colorways (Pick & Name Colors)
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setColorways((prev) => [
                        ...prev,
                        { name: '', hex_primary: '#1E40AF', hex_secondary: '#FFFFFF', preview_image_url: '' },
                      ])
                    }
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    + Add Colorway
                  </button>
                </div>

                {/* Quick Color Presets */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-slate-500 mr-1">Quick Add:</span>
                  {PRESET_COLORS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() =>
                        setColorways((prev) => [
                          ...prev,
                          { name: p.name, hex_primary: p.hex, hex_secondary: '#FFFFFF', preview_image_url: '' },
                        ])
                      }
                      className="px-2 py-1 rounded-md border border-slate-200 hover:border-slate-900 inline-flex items-center gap-1.5"
                    >
                      <span className="w-3 h-3 rounded-full border border-slate-300" style={{ backgroundColor: p.hex }} />
                      {p.name}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  {colorways.map((cw, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        value={cw.name}
                        onChange={(e) =>
                          setColorways((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, name: e.target.value } : c))
                          )
                        }
                        placeholder="Color name (e.g. Royal Blue)"
                        className="col-span-4 px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                      <div className="col-span-2 flex items-center gap-1">
                        <input
                          type="color"
                          value={cw.hex_primary}
                          onChange={(e) =>
                            setColorways((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, hex_primary: e.target.value } : c))
                            )
                          }
                          className="h-8 w-10 rounded border border-slate-200 cursor-pointer"
                        />
                        <input
                          value={cw.hex_primary}
                          onChange={(e) =>
                            setColorways((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, hex_primary: e.target.value } : c))
                            )
                          }
                          className="w-full px-1.5 py-1 text-xs rounded border border-slate-200 font-mono"
                        />
                      </div>
                      <input
                        type="color"
                        title="Secondary accent color"
                        value={cw.hex_secondary || '#ffffff'}
                        onChange={(e) =>
                          setColorways((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, hex_secondary: e.target.value } : c))
                          )
                        }
                        className="col-span-1 h-8 w-full rounded border border-slate-200 cursor-pointer"
                      />
                      <select
                        value={cw.preview_image_url}
                        onChange={(e) =>
                          setColorways((prev) =>
                            prev.map((c, i) =>
                              i === idx ? { ...c, preview_image_url: e.target.value } : c
                            )
                          )
                        }
                        className="col-span-4 px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="">Default image</option>
                        {mediaUrls.map((u, mIdx) => (
                          <option key={mIdx} value={u}>
                            Media #{mIdx + 1}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setColorways((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 text-red-500 justify-self-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Collar Types (Add/Remove inside listing) */}
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Collar Types (Optional Variants)
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {COLLAR_PRESETS.map((preset) => {
                    const exists = collarOptions.some((c) => c.name === preset);
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setCollarOptions((prev) =>
                            exists
                              ? prev.filter((c) => c.name !== preset)
                              : [...prev, { name: preset, price_delta: 0 }]
                          )
                        }
                        className={`px-2.5 py-1 rounded-md border transition ${
                          exists
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-900'
                        }`}
                      >
                        {exists ? '✓ ' : '+ '}
                        {preset}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    value={newCollarName}
                    onChange={(e) => setNewCollarName(e.target.value)}
                    placeholder="Add custom collar type..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCollarName.trim()) return;
                      setCollarOptions((prev) => [...prev, { name: newCollarName.trim(), price_delta: 0 }]);
                      setNewCollarName('');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                  >
                    Add Collar
                  </button>
                </div>
                {collarOptions.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {collarOptions.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                      >
                        <span className="font-medium">{c.name}</span>
                        <input
                          type="number"
                          step="0.01"
                          value={c.price_delta}
                          onChange={(e) =>
                            setCollarOptions((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, price_delta: Number(e.target.value) } : item
                              )
                            )
                          }
                          title="Extra $/piece"
                          className="w-14 px-1.5 py-0.5 rounded border border-slate-200 bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setCollarOptions((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-red-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Allowed Fabrics + Inline Fabric Creator */}
              <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Allowed Fabrics</h3>
                  <button
                    type="button"
                    onClick={() => setShowInlineFabric((v) => !v)}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    {showInlineFabric ? 'Close' : '+ Create New Fabric Here'}
                  </button>
                </div>

                {showInlineFabric && (
                  <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                    <input
                      value={inlineFabName}
                      onChange={(e) => setInlineFabName(e.target.value)}
                      placeholder="Fabric name *"
                      className="px-2.5 py-1.5 text-xs rounded border border-slate-200 bg-white"
                    />
                    <input
                      type="number"
                      value={inlineFabGsm}
                      onChange={(e) => setInlineFabGsm(e.target.value)}
                      placeholder="GSM (e.g. 160)"
                      className="px-2.5 py-1.5 text-xs rounded border border-slate-200 bg-white"
                    />
                    <input
                      value={inlineFabComp}
                      onChange={(e) => setInlineFabComp(e.target.value)}
                      placeholder="Composition"
                      className="px-2.5 py-1.5 text-xs rounded border border-slate-200 bg-white"
                    />
                    <button
                      type="button"
                      disabled={savingInlineFab}
                      onClick={handleInlineCreateFabric}
                      className="px-3 py-1.5 rounded bg-slate-900 text-white text-xs font-medium disabled:opacity-50"
                    >
                      {savingInlineFab ? 'Adding...' : 'Save & Attach'}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {fabrics.map((f) => {
                    const link = selectedFabrics.find((sf) => sf.fabric_id === f.id);
                    return (
                      <div
                        key={f.id}
                        className={`p-3 rounded-lg border flex items-center justify-between gap-2 ${
                          link
                            ? 'border-slate-900 bg-slate-50 dark:bg-slate-800/60'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(link)}
                            onChange={() => toggleDesignFabric(f.id)}
                          />
                          <span>
                            {f.name} {f.gsm ? `(${f.gsm} GSM)` : ''}
                          </span>
                        </label>
                        {link && (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="0.01"
                              value={link.price_delta}
                              onChange={(e) =>
                                setSelectedFabrics((prev) =>
                                  prev.map((sf) =>
                                    sf.fabric_id === f.id
                                      ? { ...sf, price_delta: Number(e.target.value) }
                                      : sf
                                  )
                                )
                              }
                              title="Price delta ($)"
                              className="w-16 px-2 py-1 text-xs rounded border border-slate-200 bg-white dark:bg-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedFabrics((prev) =>
                                  prev.map((sf) => ({ ...sf, is_default: sf.fabric_id === f.id }))
                                )
                              }
                              className={`px-2 py-0.5 rounded text-[11px] ${
                                link.is_default
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {link.is_default ? 'Default' : 'Set Default'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Configurable Customer Fields (Sports vs Corporate/Uniform) */}
              <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Customer Order Form Fields
                    </h3>
                    <p className="text-xs text-slate-500">
                      Choose which personalization sections, fonts, and colors customers see on this listing.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAllowLogo(true);
                        setAllowRoster(true);
                        setCustomSchema({
                          ...DEFAULT_CUSTOMIZATION_SCHEMA,
                          enableNameStyle: true,
                          enableNumberStyle: true,
                          enableTeamName: true,
                        });
                      }}
                      className="px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium hover:bg-slate-50"
                    >
                      Sports Kit Preset
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAllowLogo(true);
                        setAllowRoster(false);
                        setCustomSchema({
                          ...DEFAULT_CUSTOMIZATION_SCHEMA,
                          logoSlots: ['Company / Chest Logo', 'Sleeve Logo'],
                          enableNameStyle: false,
                          enableNumberStyle: false,
                          enableTeamName: false,
                        });
                      }}
                      className="px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium hover:bg-slate-50"
                    >
                      Corporate Uniform Preset
                    </button>
                  </div>
                </div>

                {/* Section Toggles */}
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={allowLogo} onChange={(e) => setAllowLogo(e.target.checked)} />
                    Logo Upload Slots
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customSchema.enableNameStyle}
                      onChange={(e) =>
                        setCustomSchema((prev) => ({ ...prev, enableNameStyle: e.target.checked }))
                      }
                    />
                    Name Style & Position
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customSchema.enableNumberStyle}
                      onChange={(e) =>
                        setCustomSchema((prev) => ({ ...prev, enableNumberStyle: e.target.checked }))
                      }
                    />
                    Number Style & Position
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customSchema.enableTeamName}
                      onChange={(e) =>
                        setCustomSchema((prev) => ({ ...prev, enableTeamName: e.target.checked }))
                      }
                    />
                    Team Name & Position
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={allowRoster} onChange={(e) => setAllowRoster(e.target.checked)} />
                    Player Roster Table
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowColorCustom}
                      onChange={(e) => setAllowColorCustom(e.target.checked)}
                    />
                    Additional Notes
                  </label>
                </div>

                {/* Logo Slots */}
                {allowLogo && (
                  <div className="space-y-2 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg">
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Logo Upload Slots</div>
                    <div className="flex flex-wrap gap-1.5">
                      {customSchema.logoSlots.map((slot, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-xs"
                        >
                          {slot}
                          <button
                            type="button"
                            onClick={() =>
                              setCustomSchema((prev) => ({
                                ...prev,
                                logoSlots: prev.logoSlots.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-red-500"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <input
                        value={newLogoSlot}
                        onChange={(e) => setNewLogoSlot(e.target.value)}
                        placeholder="Add logo slot (e.g. Back Collar)"
                        className="flex-1 px-2.5 py-1 text-xs rounded border border-slate-200 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newLogoSlot.trim()) return;
                          setCustomSchema((prev) => ({
                            ...prev,
                            logoSlots: [...prev.logoSlots, newLogoSlot.trim()],
                          }));
                          setNewLogoSlot('');
                        }}
                        className="px-3 py-1 rounded border border-slate-200 bg-white text-xs font-medium"
                      >
                        Add Slot
                      </button>
                    </div>
                  </div>
                )}

                {/* Allowed Fonts & Text/Number Colors */}
                {(customSchema.enableNameStyle || customSchema.enableNumberStyle || customSchema.enableTeamName) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg">
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Allowed Fonts (Open-Source Google Fonts — Live Preview)
                      </div>
                      {(() => {
                        const allFonts = Array.from(new Set([...FONT_PRESETS, ...customSchema.allowedFonts]));
                        const href = buildGoogleFontsHref(allFonts);
                        return href ? <link rel="stylesheet" href={href} /> : null;
                      })()}
                      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                        {Array.from(new Set([...FONT_PRESETS, ...customSchema.allowedFonts])).map((font) => {
                          const active = customSchema.allowedFonts.includes(font);
                          return (
                            <button
                              key={font}
                              type="button"
                              onClick={() =>
                                setCustomSchema((prev) => ({
                                  ...prev,
                                  allowedFonts: active
                                    ? prev.allowedFonts.filter((f) => f !== font)
                                    : [...prev.allowedFonts, font],
                                }))
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-xs border text-left cursor-pointer ${
                                active
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-900'
                              }`}
                            >
                              <div
                                className="text-sm leading-tight"
                                style={{ fontFamily: `'${font}', sans-serif` }}
                              >
                                PLAYER
                              </div>
                              <div className="text-[10px] opacity-75">{font}</div>
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          value={newFontName}
                          onChange={(e) => setNewFontName(e.target.value)}
                          placeholder="Add any Google Font (e.g. Kanit, Orbitron)"
                          className="flex-1 px-2.5 py-1 text-xs rounded border border-slate-200 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const f = newFontName.trim();
                            if (!f) return;
                            setCustomSchema((prev) => ({
                              ...prev,
                              allowedFonts: prev.allowedFonts.includes(f)
                                ? prev.allowedFonts
                                : [...prev.allowedFonts, f],
                            }));
                            setNewFontName('');
                          }}
                          className="px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-medium cursor-pointer"
                        >
                          Add Font
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Allowed Name / Number Colors
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {customSchema.allowedTextColors.map((tc: TextColorOption, idx: number) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-white border border-slate-200 text-xs"
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-slate-300"
                              style={{ backgroundColor: tc.hex }}
                            />
                            {tc.name}
                            <button
                              type="button"
                              onClick={() =>
                                setCustomSchema((prev) => ({
                                  ...prev,
                                  allowedTextColors: prev.allowedTextColors.filter((_, i) => i !== idx),
                                }))
                              }
                              className="text-red-500"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={newTextColorHex}
                          onChange={(e) => setNewTextColorHex(e.target.value)}
                          className="h-7 w-8 rounded border border-slate-200 cursor-pointer"
                        />
                        <input
                          value={newTextColorName}
                          onChange={(e) => setNewTextColorName(e.target.value)}
                          placeholder="Color name"
                          className="flex-1 px-2 py-1 text-xs rounded border border-slate-200 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newTextColorName.trim()) return;
                            setCustomSchema((prev) => ({
                              ...prev,
                              allowedTextColors: [
                                ...prev.allowedTextColors,
                                { name: newTextColorName.trim(), hex: newTextColorHex },
                              ],
                            }));
                            setNewTextColorName('');
                          }}
                          className="px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-medium"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Publish Status & Save */}
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CatalogDesignStatus)}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="draft">Draft</option>
                  <option value="active">Active (Live on Storefront)</option>
                  <option value="archived">Archived</option>
                </select>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  {editingId ? 'Save Changes' : 'Create Design'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
