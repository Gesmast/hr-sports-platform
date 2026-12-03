import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { Suspense } from 'react';
import { createClient } from '@/lib/supabase/server';
import { DesignOrderConfigurator } from '@/components/catalog/DesignOrderConfigurator';
import type { CatalogDesign } from '@/types';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function getDesignBySlug(slug: string): Promise<CatalogDesign | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('catalog_designs')
    .select(
      `
      *,
      tiers:design_price_tiers(*),
      colorways:design_colorways(*),
      fabrics:design_fabrics(*, fabric:fabrics(*))
    `
    )
    .eq('slug', slug)
    .eq('status', 'active')
    .single();

  if (error || !data) return null;
  return data as CatalogDesign;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const design = await getDesignBySlug(slug);
  if (!design) return { title: 'Design Not Found | HR Sports' };
  return {
    title: `${design.title} (${design.sku}) | HR Sports`,
    description:
      design.short_description ||
      design.description ||
      `Customize and order ${design.title} directly from HR Sports Lahore.`,
  };
}

export default async function ApparelDesignPage({ params }: PageProps) {
  const { slug } = await params;
  const design = await getDesignBySlug(slug);

  if (!design) {
    notFound();
  }

  return (
    <Suspense fallback={<div className="py-20 text-center text-sm text-[#6E6E73]">Loading...</div>}>
      <DesignOrderConfigurator design={design} />
    </Suspense>
  );
}
