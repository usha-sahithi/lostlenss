import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import {
  LayoutDashboard, Search, HandHeart, FileText, BrainCircuit, Bell,
  Route, UserRound, LogOut, Menu, X, ShieldCheck,
} from 'lucide-react';

const nav = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/report-lost', label: 'Report Lost', icon: Search },
  { to: '/dashboard/report-found', label: 'Report Found', icon: HandHeart },
  { to: '/dashboard/my-reports', label: 'My Reports', icon: FileText },
  { to: '/dashboard/matches', label: 'Potential Matches', icon: BrainCircuit },
  { to: '/dashboard/notifications', label: 'Notifications', icon: Bell },
  { to: '/dashboard/recovery', label: 'Recovery Tracker', icon: Route },
  { to: '/dashboard/profile', label: 'Profile', icon: UserRound },
];

export default function DashboardLayout() {
  const { user, profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
      isActive ? 'bg-primary text-white shadow-soft' : 'text-ink/75 hover:bg-ice hover:text-navy'
    }`;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-2 pt-6">
        <p className="text-xs font-bold uppercase tracking-widest text-ink/40">Signed in as</p>
        <p className="mt-1 truncate font-bold text-navy">{profile?.display_name ?? user?.email}</p>
      </div>
      <nav className="mt-2 flex-1 space-y-1 px-3" aria-label="Dashboard">
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={linkCls} onClick={() => setOpen(false)}>
            <n.icon className="h-4.5 w-4.5 h-[18px] w-[18px]" />
            {n.label}
          </NavLink>
        ))}
        {profile?.role === 'admin' && (
          <NavLink to="/dashboard/admin" className={linkCls} onClick={() => setOpen(false)}>
            <ShieldCheck className="h-[18px] w-[18px]" /> Admin
          </NavLink>
        )}
      </nav>
      <div className="border-t border-soft/60 p-3">
        <button
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-error transition hover:bg-error-light"
          onClick={async () => {
            await signOut();
            navigate('/');
          }}
        >
          <LogOut className="h-[18px] w-[18px]" /> Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-softgrey/70">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-soft/60 bg-white/90 px-4 backdrop-blur lg:hidden">
        <span className="font-extrabold tracking-tight text-navy">LOST<span className="text-primary">LENS</span></span>
        <button className="rounded-lg p-2 text-navy hover:bg-ice" onClick={() => setOpen((v) => !v)} aria-label="Toggle sidebar" aria-expanded={open}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-navy/30 backdrop-blur-sm" />
          <aside className="absolute left-0 top-0 h-full w-72 border-r border-soft/60 bg-white" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="mx-auto flex max-w-[1600px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-soft/60 bg-white lg:block">
          {sidebar}
        </aside>
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
