import type { Metadata } from 'next';
import './globals.css';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { StorefrontPreviewBridge } from '@/components/shared/StorefrontPreviewBridge';
import { SITE_CONFIG } from '@/lib/constants';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.url),
  title: {
    default: 'HR Sports — Precision OEM & Custom Sports Apparel Manufacturer',
    template: '%s | HR Sports',
  },
  description: SITE_CONFIG.description,
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon.png', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/favicon.png',
  },
  keywords: [
    'custom sportswear manufacturer',
    'OEM clothing factory',
    'sublimated jerseys wholesale',
    'activewear manufacturing',
    'athletic team kits factory',
    'corporate sports uniforms',
    'private label activewear',
  ],
  authors: [{ name: 'HR Sports International' }],
  creator: 'HR Sports',
  publisher: 'HR Sports',
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_CONFIG.url,
    siteName: SITE_CONFIG.name,
    title: 'HR Sports — Precision OEM & Custom Sports Apparel Manufacturer',
    description: SITE_CONFIG.description,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_CONFIG.name,
    legalName: SITE_CONFIG.legalName,
    url: SITE_CONFIG.url,
    logo: `${SITE_CONFIG.url}/logo.png`,
    description: SITE_CONFIG.description,
    publishingPrinciples: `${SITE_CONFIG.url}/terms-of-service`,
    privacyPolicy: `${SITE_CONFIG.url}/privacy-policy`,
    termsOfService: `${SITE_CONFIG.url}/terms-of-service`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE_CONFIG.address,
      addressCountry: 'PK',
    },
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: SITE_CONFIG.phone,
      contactType: 'sales and manufacturing inquiry',
      email: SITE_CONFIG.email,
      availableLanguage: ['English', 'German', 'French'],
    },
  };

  return (
    <html lang="en" suppressHydrationWarning className="scroll-smooth">
      <head>
        <link rel="privacy-policy" href="https://thehrsports.com/privacy-policy" />
        <link rel="terms-of-service" href="https://thehrsports.com/terms-of-service" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen flex flex-col bg-white text-ink antialiased">
        <StorefrontPreviewBridge />
        <AnnouncementBar />
        <Header />
        <div className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
