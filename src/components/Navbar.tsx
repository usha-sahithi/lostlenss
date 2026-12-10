import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Menu, X, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Spinner } from './ui';

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/explore', label: 'Explore' },
  { to: '/about', label: 'About' },
];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="LOSTLENS home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-soft">
        <Search className="h-5 w-5" strokeWidth={2.4} />
      </span>
      <span className={`text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy'}`}>
        LOST<span className="text-primary">LENS</span>
      </span>
    </Link>
  );
}

export default function Navbar() {
  const { user, profile, loading, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `relative px-1 py-2 text-sm font-semibold transition-colors hover:text-primary ${
      isActive ? 'text-primary' : 'text-ink/80'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-soft/60 bg-white/85 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8" aria-label="Main">
        <Logo />
        <div className="hidden items-center gap-7 md:flex">
          {navLinks.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkCls}>
              {({ isActive }) => (
                <>
                  {l.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-primary"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
          {user && profile?.role === 'admin' && (
            <NavLink to="/admin" className={linkCls}>
              {({ isActive }) => (
                <>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-4 w-4" /> Admin
                  </span>
                  {isActive && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-primary"
                    />
                  )}
                </>
              )}
            </NavLink>
          )}
        </div>
        <div className="hidden items-center gap-3 md:flex">
          {loading ? (
            <Spinner className="h-5 w-5 text-primary" />
          ) : user ? (
            <>
              <Link to="/dashboard" className="btn-secondary">
                <LayoutDashboard className="h-4 w-4" /> Dashboard
              </Link>
              <button
                className="btn-ghost"
                onClick={async () => {
                  await signOut();
                  navigate('/');
                }}
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link to="/signin" className="btn-ghost">
                Sign In
              </Link>
              <Link to="/register" className="btn-primary">
                Get Started
              </Link>
            </>
          )}
        </div>
        <button
          className="rounded-lg p-2 text-navy transition hover:bg-ice md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Toggle menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>
      {open && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="border-t border-soft/60 bg-white px-4 pb-4 md:hidden"
        >
          <div className="flex flex-col gap-1 pt-2">
            {navLinks.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2.5 text-sm font-semibold ${
                    isActive ? 'bg-ice text-primary' : 'text-ink/80'
                  }`
                }
                onClick={() => setOpen(false)}
              >
                {l.label}
              </NavLink>
            ))}
            {user && profile?.role === 'admin' && (
              <NavLink
                to="/admin"
                className="rounded-lg px-3 py-2.5 text-sm font-semibold text-ink/80"
                onClick={() => setOpen(false)}
              >
                Admin
              </NavLink>
            )}
            <div className="mt-2 flex gap-2">
              {user ? (
                <>
                  <Link to="/dashboard" className="btn-secondary flex-1" onClick={() => setOpen(false)}>
                    Dashboard
                  </Link>
                  <button
                    className="btn-ghost flex-1"
                    onClick={async () => {
                      setOpen(false);
                      await signOut();
                      navigate('/');
                    }}
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/signin" className="btn-secondary flex-1" onClick={() => setOpen(false)}>
                    Sign In
                  </Link>
                  <Link to="/register" className="btn-primary flex-1" onClick={() => setOpen(false)}>
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </header>
  );
}
