import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://openforge-murex.vercel.app'),
  title: 'OpenForge — AI Software Studio',
  description:
    'Type an idea, get a working web app. AI plans, writes, installs, and runs your project live in the browser.',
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
    title: 'OpenForge — AI Software Studio',
    description:
      'Type an idea, get a working web app. AI plans, writes, installs, and runs your project live in the browser.',
    images: [{ url: '/logo-full.png', width: 2172, height: 724, alt: 'OpenForge' }],
    siteName: 'OpenForge',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OpenForge — AI Software Studio',
    description:
      'Type an idea, get a working web app. AI plans, writes, installs, and runs your project live in the browser.',
    images: ['/logo-full.png'],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
