'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2 } from 'lucide-react';
import type { StyleCategory, CatalogDesign } from '@/types';

interface StyleCategoryProductListProps {
  category: StyleCategory;
}

function normalizeSubcategory(slug: string): string[] {
  const s = slug.toLowerCase();
  if (s === 'corporate-uniforms' || s === 'corporate') return ['corporate-uniforms', 'corporate'];
  if (s === 'security-uniforms' || s === 'security') return ['security-uniforms', 'security'];
  if (s === 'promotional-uniforms' || s === 'promotional') return ['promotional-uniforms', 'promotional'];
  return [s];
}

export function StyleCategoryProductList({ category }: StyleCategoryProductListProps) {
  const [designs, setDesigns] = useState<CatalogDesign[]>([]);
  const [loading, setLoading] = useState(true);
  const [fabricFilter, setFabricFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch('/api/catalog');
        const json = await res.json();
        if (!active) return;
        const candidates = normalizeSubcategory(category.slug);
        const filtered = (json.designs || []).filter((d: CatalogDesign) =>
          candidates.includes(d.subcategory.toLowerCase())
        );
        setDesigns(filtered);
      } catch (err) {
        console.error('Failed to load catalog designs:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [category.slug]);

  const availableFabrics = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of designs) {
      for (const link of d.fabrics || []) {
        if (link.fabric?.id && link.fabric?.name) {
          map.set(link.fabric.id, link.fabric.name);
        }
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [designs]);

  const lowestUnitPrice = (d: CatalogDesign) => {
    if (!d.tiers || d.tiers.length === 0) return d.sample_price ?? 0;
    return Math.min(...d.tiers.map((t) => Number(t.unit_price)));
  };

  const visibleDesigns = useMemo(() => {
    let list = [...designs];
    if (fabricFilter !== 'all') {
      list = list.filter((d) => (d.fabrics || []).some((f) => f.fabric_id === fabricFilter));
    }
    if (sortBy === 'price-asc') {
      list.sort((a, b) => lowestUnitPrice(a) - lowestUnitPrice(b));
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => lowestUnitPrice(b) - lowestUnitPrice(a));
    }
    return list;
  }, [designs, fabricFilter, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 bg-white">
      {/* Header */}
      <div className="max-w-3xl mb-10">
        <p className="text-xs font-medium uppercase tracking-widest text-[#6E6E73] mb-2">
          Pre-Made 2D Apparel Catalog
        </p>
        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1F]">
          {category.name}
        </h1>
        <p className="mt-4 text-base sm:text-lg text-[#6E6E73] leading-relaxed">
          {category.description}
        </p>
      </div>

      {/* Filter & Sort Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-[#E5E7EB]">
        <div className="text-sm text-[#6E6E73]">
          {loading ? 'Loading designs...' : `${visibleDesigns.length} ${visibleDesigns.length === 1 ? 'design' : 'designs'} available`}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {availableFabrics.length > 0 && (
            <select
              value={fabricFilter}
              onChange={(e) => setFabricFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-[#E5E7EB] bg-white text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]"
            >
              <option value="all">All Fabrics</option>
              {availableFabrics.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')}
            className="px-3 py-2 text-sm rounded-lg border border-[#E5E7EB] bg-white text-[#1D1D1F] focus:outline-none focus:border-[#1D1D1F]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="py-20 flex items-center justify-center text-sm text-[#6E6E73] gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading catalog designs...
        </div>
      ) : visibleDesigns.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-[#F5F5F7] p-10 sm:p-14 text-center max-w-2xl mx-auto">
          <h2 className="text-xl font-semibold text-[#1D1D1F]">
            New {category.name} designs are being prepared
          </h2>
          <p className="mt-2 text-sm text-[#6E6E73] leading-relaxed">
            Need a custom design made from scratch right now? Share your artwork or team colors and we will prepare a quote and design proof.
          </p>
          <div className="mt-6">
            <Link
              href={`/request-a-quote?category=${encodeURIComponent(category.slug)}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D1D1F] text-white text-sm font-medium hover:bg-black transition"
            >
              Request Custom Quote
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {visibleDesigns.map((design) => {
            const fromPrice = lowestUnitPrice(design);
            return (
              <Link
                key={design.id}
                href={`/apparel/design/${design.slug}`}
                className="group flex flex-col rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden transition hover:border-[#1D1D1F]"
              >
                <div className="aspect-[4/3] w-full bg-[#F5F5F7] flex items-center justify-center p-6 overflow-hidden">
                  <img
                    src={design.front_image_url}
                    alt={design.title}
                    className="w-full h-full object-contain transition duration-300 group-hover:scale-[1.03]"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#6E6E73] mb-1">
                      <span>SKU: {design.sku}</span>
                      <span>Minimum {design.moq} pieces</span>
                    </div>
                    <h2 className="text-lg font-semibold text-[#1D1D1F] tracking-tight">
                      {design.title}
                    </h2>
                    {design.short_description && (
                      <p className="mt-1 text-sm text-[#6E6E73] line-clamp-2">
                        {design.short_description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between">
                    <div>
                      <span className="text-base font-semibold text-[#1D1D1F]">
                        From ${fromPrice.toFixed(2)}
                      </span>
                      <span className="text-xs text-[#6E6E73]"> / piece</span>
                    </div>

                    {design.colorways && design.colorways.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        {design.colorways.slice(0, 5).map((cw) => (
                          <span
                            key={cw.id}
                            title={cw.name}
                            className="w-4 h-4 rounded-full border border-[#E5E7EB]"
                            style={{ backgroundColor: cw.hex_primary }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Custom Inquiry Secondary Banner */}
      <div className="mt-16 pt-10 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-[#1D1D1F]">
            Looking for a completely custom pattern?
          </h3>
          <p className="text-sm text-[#6E6E73]">
            Submit your own artwork or tech pack through our custom inquiry flow.
          </p>
        </div>
        <Link
          href={`/request-a-quote?category=${encodeURIComponent(category.slug)}`}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E5E7EB] text-sm font-medium text-[#1D1D1F] hover:border-[#1D1D1F] transition w-fit"
        >
          Request Custom Quote
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
