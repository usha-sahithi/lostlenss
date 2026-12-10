import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search, ScanFace, BellRing, Handshake, ArrowRight, Sparkles,
  Image as ImageIcon, BrainCircuit, ShieldCheck, Bell, Route, Lock,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Reveal, AnimatedCounter } from '../components/ui';

const stats = [
  { key: 'items', label: 'Items Reported' },
  { key: 'matches', label: 'Potential Matches' },
  { key: 'recovered', label: 'Items Recovered' },
  { key: 'users', label: 'Active Users' },
];

const steps = [
  { icon: Search, title: 'Report a lost or found item', body: 'Tell us what you lost — or what you found — with photos, colours, brands and locations.' },
  { icon: ScanFace, title: 'Analyse descriptions and images', body: 'Our agents extract the characteristics that matter from every report.' },
  { icon: BrainCircuit, title: 'Discover potential matches', body: 'The matching engine compares lost and found reports and explains every score.' },
  { icon: Handshake, title: 'Verify ownership and recover', body: 'A private verification step confirms the details, then you arrange the handover.' },
];

const features = [
  { icon: ImageIcon, title: 'Smart Image Analysis', body: 'Uploaded photos are analysed to surface colour, category and visible traits.' },
  { icon: BrainCircuit, title: 'Intelligent Matching', body: 'Scores combine image, description, location and time — with a full breakdown.' },
  { icon: ShieldCheck, title: 'Secure Ownership Verification', body: 'Private characteristics are checked in a controlled challenge before handover.' },
  { icon: Bell, title: 'Notifications', body: 'Instant in-app alerts when a match, verification or recovery update arrives.' },
  { icon: Route, title: 'Recovery Tracking', body: 'A live timeline follows every item from report to reunion.' },
  { icon: Lock, title: 'Privacy Protection', body: 'Identifying details stay private until ownership is verified.' },
];

function useStats() {
  const [values, setValues] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    (async () => {
      const [items, matches, recovered, users] = await Promise.all([
        supabase.from('items').select('id', { count: 'exact', head: true }),
        supabase.from('matches').select('id', { count: 'exact', head: true }),
        supabase.from('items').select('id', { count: 'exact', head: true }).eq('status', 'recovered'),
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
      ]);
      setValues({
        items: items.count ?? 0,
        matches: matches.count ?? 0,
        recovered: recovered.count ?? 0,
        users: users.count ?? 0,
      });
    })();
  }, []);
  return values;
}

export default function Landing() {
  const statValues = useStats();

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-ice via-sky/60 to-white">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <motion.div className="absolute -top-16 -left-16 h-72 w-72 rounded-full bg-soft/50 blur-3xl" animate={{ y: [0, 20, 0] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} />
          <motion.div className="absolute top-24 right-0 h-80 w-80 rounded-full bg-primary/15 blur-3xl" animate={{ y: [0, -18, 0] }} transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }} />
          <motion.div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-sky/70 blur-3xl" animate={{ y: [0, 14, 0] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} />
        </div>

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:pb-28 lg:pt-24">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 rounded-full border border-soft/70 bg-white/70 px-3.5 py-1.5 text-xs font-bold text-deep backdrop-blur"
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" /> AI-powered lost &amp; found
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.08 }}
              className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-navy sm:text-5xl lg:text-6xl"
            >
              Lost Something?{' '}
              <span className="bg-gradient-to-r from-primary to-deep bg-clip-text text-transparent">
                Let AI Help You Find It.
              </span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.16 }}
              className="mt-5 max-w-xl text-lg leading-relaxed text-ink/70"
            >
              An intelligent lost-and-found platform that connects lost belongings with the people
              who find them — with explainable matching you can trust.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.24 }}
              className="mt-8 flex flex-wrap gap-3"
            >
              <Link to="/dashboard/report-lost" className="btn-primary">Report Lost Item <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/dashboard/report-found" className="btn-secondary">Report Found Item</Link>
              <Link to="/explore" className="btn-ghost border border-soft/60">Explore Items</Link>
            </motion.div>
          </div>

          {/* Matching illustration */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.2 }}
            className="relative mx-auto w-full max-w-md"
          >
            <div className="card relative overflow-hidden p-6">
              <div className="flex items-center justify-between">
                <span className="chip bg-ice text-deep"><Search className="h-3 w-3" /> Lost</span>
                <span className="chip bg-success-light text-success">Scanning…</span>
              </div>
              <div className="relative mt-4 grid grid-cols-2 gap-4">
                <div className="overflow-hidden rounded-xl border border-soft/70">
                  <img src="https://images.pexels.com/photos/36462069/pexels-photo-36462069.jpeg?auto=compress&cs=tinysrgb&h=650&w=940" alt="Lost blue backpack" className="h-36 w-full object-cover" />
                  <p className="p-2 text-xs font-semibold text-navy">Blue backpack</p>
                </div>
                <div className="overflow-hidden rounded-xl border border-soft/70">
                  <img src="https://images.pexels.com/photos/37580640/pexels-photo-37580640.jpeg?auto=compress&cs=tinysrgb&h=650&w=940" alt="Found blue backpack" className="h-36 w-full object-cover" />
                  <p className="p-2 text-xs font-semibold text-navy">Found nearby</p>
                </div>
                <div aria-hidden className="absolute inset-x-0 top-0 h-full overflow-hidden">
                  <div className="absolute inset-x-2 h-0.5 animate-scanline rounded bg-primary/70 shadow-[0_0_12px_2px_rgba(67,143,203,0.6)]" />
                </div>
              </div>
              <div className="mt-5 rounded-xl bg-ice/70 p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-deep">Match confidence</span>
                  <motion.span
                    initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.9, duration: 0.4 }}
                    className="font-extrabold text-success"
                  >
                    86%
                  </motion.span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                  <motion.div initial={{ width: 0 }} animate={{ width: '86%' }} transition={{ delay: 1, duration: 1, ease: 'easeOut' }} className="h-full rounded-full bg-success" />
                </div>
                <p className="mt-2 text-xs text-ink/60">Same colour, brand and location · 45 min apart</p>
              </div>
            </div>
            <motion.div
              className="absolute -bottom-5 -right-4 flex items-center gap-2 rounded-xl bg-white px-4 py-3 shadow-cardHover"
              animate={{ y: [0, -10, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Bell className="h-4 w-4 text-primary" />
              <span className="text-xs font-bold text-navy">Owner notified</span>
            </motion.div>
          </motion.div>
        </div>

        {/* Stats */}
        <div className="relative mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-soft/60 bg-white/80 p-6 shadow-card backdrop-blur sm:grid-cols-4 lg:p-8">
            {stats.map((s, i) => (
              <div key={s.key} className="text-center">
                <p className="text-3xl font-extrabold text-primary sm:text-4xl">
                  {statValues ? <AnimatedCounter value={statValues[s.key] ?? 0} /> : '—'}
                </p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-ink/60">{s.label}</p>
                <motion.div initial={{ width: 0 }} whileInView={{ width: 32 }} viewport={{ once: true }} transition={{ delay: 0.2 + i * 0.1 }} className="mx-auto mt-2 h-0.5 rounded bg-soft" />
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-xs text-ink/50">
            Live database counts. The database currently includes clearly-labelled demo data.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section className="section-pad bg-white">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <span className="chip bg-ice text-deep">How It Works</span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
                From lost to found in four steps
              </h2>
            </div>
          </Reveal>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.08}>
                <div className="card group h-full p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-cardHover">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ice text-primary transition group-hover:bg-primary group-hover:text-white">
                      <s.icon className="h-5 w-5" />
                    </span>
                    <span className="text-3xl font-extrabold text-soft">0{i + 1}</span>
                  </div>
                  <h3 className="mt-4 font-bold text-navy">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink/70">{s.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="section-pad bg-softgrey">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <span className="chip bg-ice text-deep">Features</span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
                Built for trust, powered by intelligence
              </h2>
            </div>
          </Reveal>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={i * 0.06}>
                <div className="card h-full p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-cardHover">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <f.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-bold text-navy">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink/70">{f.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="section-pad">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-primary to-deep px-6 py-16 text-center shadow-cardHover sm:px-16">
              <div aria-hidden className="pointer-events-none absolute inset-0 opacity-30">
                <motion.div className="absolute -top-10 left-10 h-48 w-48 rounded-full bg-white/20 blur-2xl" animate={{ y: [0, 16, 0] }} transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }} />
                <motion.div className="absolute bottom-0 right-8 h-56 w-56 rounded-full bg-sky/40 blur-3xl" animate={{ y: [0, -14, 0] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} />
              </div>
              <h2 className="relative text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                See the match. Find what's lost.
              </h2>
              <p className="relative mx-auto mt-3 max-w-xl text-white/85">
                Create a free account and let LOSTLENS watch the found-and-found for you.
              </p>
              <div className="relative mt-8 flex flex-wrap justify-center gap-3">
                <Link to="/register" className="btn bg-white text-primary hover:bg-ice">Get Started</Link>
                <Link to="/explore" className="btn border border-white/50 text-white hover:bg-white/10">Browse Items</Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
