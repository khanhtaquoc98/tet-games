import type { Metadata, Viewport } from 'next';
import { Anton, Be_Vietnam_Pro } from 'next/font/google';
import { AppShell } from '@/components/AppShell';
import './globals.css';

const numeral = Anton({ weight: '400', subsets: ['latin', 'vietnamese'], variable: '--font-numeral' });
const body = Be_Vietnam_Pro({ weight: ['400', '600', '700'], subsets: ['latin', 'vietnamese'], variable: '--font-body' });

export const metadata: Metadata = {
  title: 'Trò chơi Tết cho cả nhà',
  description: 'Lô tô, tiến lên, binh, poker, bầu cua, cá ngựa, ô ăn quan, caro, cờ tướng, cờ vua. Quét mã QR là cả nhà vào chơi chung.'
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
