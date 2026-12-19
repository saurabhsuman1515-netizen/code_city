import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { PwaProvider } from '@/components/pwa/PwaProvider';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://codecity-wheat.vercel.app'),
  title: {
    default: 'CodeCity — Every Codebase Has a Living Story',
    template: '%s | CodeCity',
  },
  description:
    'Explore your software architecture as a living 3D ecosystem. Discover technical debt, understand dependencies, and identify risky code visually.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    siteName: 'CodeCity',
    title: 'CodeCity — Every Codebase Has a Living Story',
    description:
      'Turn a GitHub repository into an interactive 3D city. Explore architecture, risk signals, and dependencies.',
    url: '/',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'CodeCity 3D code city' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CodeCity — Every Codebase Has a Living Story',
    description:
      'Turn a GitHub repository into an interactive 3D city. Explore architecture, risk signals, and dependencies.',
    images: ['/opengraph-image'],
  },
  applicationName: 'CodeCity',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'CodeCity',
  },
  icons: {
    icon: [
      { url: '/icons/icon-512.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#0B110E',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen bg-[#060A08] font-sans text-[#F3F7F4] antialiased">
        <AuthProvider>
          <PwaProvider>{children}</PwaProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
