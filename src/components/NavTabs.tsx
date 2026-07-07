'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const tabs = [
  { href: '/',         label: 'Fútbol',   icon: '⚽' },
  { href: '/tiktok',   label: 'TikTok',   icon: '🎵' },
  { href: '/youtube',  label: 'YouTube',  icon: '▶' },
];

export default function NavTabs() {
  const pathname = usePathname();

  return (
    <nav className="nav-bar" aria-label="Navegación principal">
      <div className="nav-inner">
        <span className="nav-brand">StreamFree</span>
        <div className="nav-tabs">
          {tabs.map((tab) => {
            const isActive = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`nav-tab${isActive ? ' active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="nav-tab-icon">{tab.icon}</span>
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
