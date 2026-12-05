import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

const SITE_URL = 'https://openforge-murex.vercel.app';
const TITLE = 'OpenForge — AI Software Studio';
const DESCRIPTION =
  'Type an idea, get a working web app. OpenForge plans, writes, installs, and runs your project live in the browser with AI — no setup required.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: '%s | OpenForge',
  },
  description: DESCRIPTION,
  keywords: [
    'AI software studio',
    'AI app builder',
    'type an idea get an app',
    'AI code generator',
    'WebContainer',
    'browser IDE',
    'vite react typescript',
    'AI web app builder',
    'open source AI builder',
    'in-browser development',
  ],
  authors: [{ name: 'Manoj Kumar', url: 'https://manoj-profile-ebon.vercel.app' }],
  creator: 'Manoj Kumar',
  publisher: 'OpenForge',
  category: 'technology',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon16.png', type: 'image/png', sizes: '16x16' },
      { url: '/icon32.png', type: 'image/png', sizes: '32x32' },
      { url: '/icon48.png', type: 'image/png', sizes: '48x48' },
      { url: '/icon64.png', type: 'image/png', sizes: '64x64' },
      { url: '/icon96.png', type: 'image/png', sizes: '96x96' },
      { url: '/icon128.png', type: 'image/png', sizes: '128x128' },
      { url: '/icon192.png', type: 'image/png', sizes: '192x192' },
      { url: '/icon512.png', type: 'image/png', sizes: '512x512' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: 'OpenForge',
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: '/logo-full.png',
        width: 2172,
        height: 724,
        alt: 'OpenForge — AI Software Studio',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/logo-full.png'],
    creator: '@openforge',
  },
  verification: {
    // Add Google Search Console token here when available:
    // google: 'your-verification-code',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#07070f' },
    { media: '(prefers-color-scheme: light)', color: '#07070f' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
