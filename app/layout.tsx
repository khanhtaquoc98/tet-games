import type { Metadata, Viewport } from 'next';
import { Anton, Be_Vietnam_Pro } from 'next/font/google';
import { AppShell } from '@/components/AppShell';
import './globals.css';

const numeral = Anton({ weight: '400', subsets: ['latin', 'vietnamese'], variable: '--font-numeral' });
const body = Be_Vietnam_Pro({ weight: ['400', '600', '700'], subsets: ['latin', 'vietnamese'], variable: '--font-body' });

const title = 'Trò chơi Tết cho cả nhà';
const description = 'Lô tô, tiến lên, binh, cát-tê, poker, bầu cua, cá ngựa, ô ăn quan, caro, cờ tướng, cờ vua. Quét mã QR là cả nhà vào chơi chung.';

// The picture for shared links is app/opengraph-image.jpg
export const metadata: Metadata = {
  metadataBase: new URL('https://tet-games.vercel.app'),
  title,
  description,
  openGraph: { title, description, siteName: title, type: 'website', locale: 'vi_VN' },
  twitter: { card: 'summary_large_image' }
};

export const viewport: Viewport = { themeColor: '#0a5052', viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${numeral.variable} ${body.variable}`}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
