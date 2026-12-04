export interface CatalogFontOption {
  name: string;
  category: 'Athletic' | 'Condensed' | 'Display' | 'Sans' | 'Serif';
}

export const OPEN_SOURCE_GOOGLE_FONTS: CatalogFontOption[] = [
  { name: 'Bebas Neue', category: 'Athletic' },
  { name: 'Graduate', category: 'Athletic' },
  { name: 'Black Ops One', category: 'Athletic' },
  { name: 'Russo One', category: 'Athletic' },
  { name: 'Anton', category: 'Condensed' },
  { name: 'Teko', category: 'Condensed' },
  { name: 'Oswald', category: 'Condensed' },
  { name: 'Barlow Condensed', category: 'Condensed' },
  { name: 'Archivo Black', category: 'Display' },
  { name: 'Bungee', category: 'Display' },
  { name: 'Righteous', category: 'Display' },
  { name: 'Staatliches', category: 'Display' },
  { name: 'Montserrat', category: 'Sans' },
  { name: 'Inter', category: 'Sans' },
  { name: 'Playfair Display', category: 'Serif' },
];

export function buildGoogleFontsHref(fontNames: string[]): string | null {
  const clean = Array.from(
    new Set(
      fontNames
        .map((f) => f.trim())
        .filter(Boolean)
    )
  );
  if (clean.length === 0) return null;
  const params = clean
    .map((name) => `family=${encodeURIComponent(name).replace(/%20/g, '+')}:wght@400;600;700`)
    .join('&');
  return `https://fonts.googleapis.com/css2?${params}&display=swap`;
}
