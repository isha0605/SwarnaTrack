'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard, TrendingUp, Gem, Boxes, Users, FileClock, ShoppingCart, Hammer, Landmark,
  FileSpreadsheet, LogOut, Menu, Coins,
} from 'lucide-react';
import { api, useApi } from '@/lib/client';

export const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/rates', label: 'Gold Rates', icon: TrendingUp },
  { href: '/inventory', label: 'Inventory', icon: Gem },
  { href: '/bullion', label: 'Bullion Lots', icon: Boxes },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/memos', label: 'Approval Memos', icon: FileClock },
  { href: '/sales', label: 'Sales', icon: ShoppingCart },
  { href: '/karigars', label: 'Karigars', icon: Hammer },
  { href: '/girvi', label: 'Girvi Loans', icon: Landmark },
  { href: '/reports', label: 'Reports', icon: FileSpreadsheet },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { data } = useApi('/api/auth/me');

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  }

  return (
    <>
      <header className="mobile-bar d-lg-none">
        <button type="button" className="btn btn-sm btn-outline-light" onClick={() => setOpen(!open)} aria-label="Menu">
          <Menu size={18} />
        </button>
        <span className="brand-text ms-2">SwarnaTrack</span>
      </header>
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">
            <Coins size={20} />
          </span>
          <div>
            <div className="brand-text">SwarnaTrack</div>
            <div className="brand-sub">{data?.user?.shop_name || 'Jewellery CRM'}</div>
          </div>
        </div>
        <nav className="nav flex-column">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} className={`nav-link ${active ? 'active' : ''}`} onClick={() => setOpen(false)}>
                <Icon size={18} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="small text-truncate">{data?.user?.name}</div>
          <div className="small opacity-75 text-truncate mb-2">{data?.user?.email}</div>
          <button type="button" className="btn btn-sm btn-outline-light w-100" onClick={logout}>
            <LogOut size={14} className="me-1" /> Sign out
          </button>
        </div>
      </aside>
      {open && <div className="sidebar-scrim d-lg-none" onClick={() => setOpen(false)} />}
    </>
  );
}
