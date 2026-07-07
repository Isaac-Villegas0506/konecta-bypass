import type { Metadata } from 'next';
import './globals.css';
import NavTabs from '@/components/NavTabs';

export const metadata: Metadata = {
  title: 'StreamFree — Fútbol y TikTok sin restricciones',
  description: 'Mira fútbol en vivo y TikToks sin anuncios, sin bloqueos.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <NavTabs />
        {children}
      </body>
    </html>
  );
}
