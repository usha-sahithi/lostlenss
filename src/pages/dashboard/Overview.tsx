import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { supabase, matchBand, type Item, type Match, type AppNotification } from '../../lib/supabase';
import { Spinner, SkeletonCard, EmptyState } from '../../components/ui';
import { Search, HandHeart, FileText, BrainCircuit, Bell, Route, TrendingUp, PackageCheck, PackageSearch, Users } from 'lucide-react';

export default function Overview() {
  const { user, profile } = useAuth();
  const [stats, setStats] = useState<{ items: number; lost: number; matches: number; recovered: number } | null>(null);
  const [recent, setRecent] = useState<Item[] | null>(null);
  const [topMatch, setTopMatch] = useState<Match | null>(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [items, lost, matches, recovered, recentItems, notifs] = await Promise.all([
        supabase.from('items').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('items').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('report_type', 'lost').neq('status', 'recovered'),
        supabase.from('matches').select('id', { count: 'exact', head: true }),
        supabase.from('items').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('status', 'recovered'),
        supabase.from('items').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(4),
        supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
      ]);
      setStats({
        items: items.count ?? 0,
        lost: lost.count ?? 0,
        matches: matches.count ?? 0,
        recovered: recovered.count ?? 0,
      });
      setRecent(recentItems.data ?? []);
      const unreadN = (notifs.data ?? []).filter((n: AppNotification) => !n.is_read).length;
      setUnread(unreadN);

      // Top match for this user's items
      const { data: myItems } = await supabase.from('items').select('id, report_type').eq('user_id', user.id);
      if (myItems && myItems.length > 0) {
        const lostIds = myItems.filter((i) => i.report_type === 'lost').map((i) => i.id);
        const foundIds = myItems.filter((i) => i.report_type === 'found').map((i) => i.id);
        let query = supabase.from('matches').select('*, lost_item:items!matches_lost_item_id_fkey(*), found_item:items!matches_found_item_id_fkey(*)').order('confidence_score', { ascending: false }).limit(1);
        if (lostIds.length > 0) query = query.in('lost_item_id', lostIds);
        else if (foundIds.length > 0) query = query.in('found_item_id', foundIds);
        else query = query.limit(0);
        const { data: m } = await query;
        if (m && m.length > 0) setTopMatch(m[0] as unknown as Match);
      }
    })();
  }, [user]);

  const cards = [
    { label: 'Total Reports', value: stats?.items, icon: FileText, to: '/dashboard/my-reports' },
    { label: 'Active Lost Reports', value: stats?.lost, icon: PackageSearch, to: '/dashboard/my-reports' },
    { label: 'Potential Matches', value: stats?.matches, icon: BrainCircuit, to: '/dashboard/matches' },
    { label: 'Recovered Items', value: stats?.recovered, icon: PackageCheck, to: '/dashboard/recovery' },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
            Welcome back, {profile?.display_name?.split(' ')[0] ?? 'friend'}
          </h1>
          <p className="mt-1 text-sm text-ink/60">Here's where your items stand today.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/dashboard/report-lost" className="btn-primary"><Search className="h-4 w-4" /> Report Lost</Link>
          <Link to="/dashboard/report-found" className="btn-secondary"><HandHeart className="h-4 w-4" /> Report Found</Link>
        </div>
      </div>

      {/* Stat cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className="card group p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-cardHover">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ice text-primary transition group-hover:bg-primary group-hover:text-white">
                <c.icon className="h-5 w-5" />
              </span>
              {stats === null ? <Spinner className="h-4 w-4 text-soft" /> : <span className="text-2xl font-extrabold text-navy">{c.value}</span>}
            </div>
            <p className="mt-3 text-xs font-bold uppercase tracking-wide text-ink/50">{c.label}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        {/* Recent activity */}
        <div className="card p-6 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-navy">Recent reports</h2>
            <Link to="/dashboard/my-reports" className="text-sm font-semibold text-primary hover:underline">View all</Link>
          </div>
          {recent === null && <div className="mt-4 grid gap-3">{[...Array(3)].map((_, i) => <SkeletonCard key={i} />)}</div>}
          {recent && recent.length === 0 && (
            <div className="mt-4">
              <EmptyState
                icon={<FileText className="h-6 w-6" />}
                title="No reports yet"
                body="Report a lost or found item and the agents will start working for you."
                action={<Link to="/dashboard/report-lost" className="btn-primary">Create your first report</Link>}
              />
            </div>
          )}
          <div className="mt-4 space-y-3">
            {recent?.map((r) => (
              <Link key={r.id} to={`/items/${r.id}`} className="flex items-center gap-4 rounded-xl border border-soft/60 p-3 transition hover:border-primary/40 hover:bg-ice/40">
                {r.image_urls[0] ? (
                  <img src={r.image_urls[0]} alt="" className="h-12 w-12 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-ice text-soft"><PackageSearch className="h-5 w-5" /></span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-navy">{r.item_name}</p>
                  <p className="text-xs text-ink/60">{r.report_type === 'lost' ? 'Lost' : 'Found'} · {r.event_date} · {r.location}</p>
                </div>
                <span className={`chip ${r.report_type === 'lost' ? 'bg-warning-light text-warning' : 'bg-success-light text-success'}`}>{r.report_type}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Match suggestion + notifications */}
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-navy">Top match suggestion</h2>
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
            {topMatch ? (
              <div className="mt-4">
                <div className="flex items-center gap-4">
                  <div className="flex -space-x-4">
                    {[topMatch.lost_item, topMatch.found_item].map((it, idx) =>
                      it?.image_urls[0] ? (
                        <img key={idx} src={it.image_urls[0]} alt="" className="h-14 w-14 rounded-xl border-2 border-white object-cover shadow-soft" />
                      ) : (
                        <span key={idx} className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-white bg-ice text-soft shadow-soft"><PackageSearch className="h-5 w-5" /></span>
                      ),
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className={`chip ${matchBand(topMatch.confidence_score).cls}`}>{matchBand(topMatch.confidence_score).label}</span>
                    <p className="mt-1 text-2xl font-extrabold text-navy">{topMatch.confidence_score}%</p>
                  </div>
                </div>
                <Link to="/dashboard/matches" className="btn-secondary mt-4 w-full">View Match Details</Link>
              </div>
            ) : (
              <p className="mt-3 text-sm text-ink/60">
                No matches yet. Matches appear when your reports are compared against opposite-type reports.
              </p>
            )}
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-navy">Notifications</h2>
              {unread > 0 && <span className="chip bg-error text-white">{unread} new</span>}
            </div>
            <p className="mt-2 text-sm text-ink/60">
              {unread > 0 ? `You have ${unread} unread notification${unread === 1 ? '' : 's'}.` : 'You are all caught up.'}
            </p>
            <Link to="/dashboard/notifications" className="btn-secondary mt-4 w-full"><Bell className="h-4 w-4" /> Open Notification Centre</Link>
          </div>

          <div className="card border-primary/20 bg-ice/60 p-6">
            <div className="flex items-center gap-2">
              <Route className="h-4 w-4 text-primary" />
              <h2 className="font-bold text-navy">Recovery tracker</h2>
            </div>
            <p className="mt-2 text-sm text-ink/70">Follow every item from report to reunion on a live timeline.</p>
            <Link to="/dashboard/recovery" className="btn-primary mt-4 w-full">Open Recovery Tracker</Link>
          </div>
        </div>
      </div>

      {profile?.role === 'admin' && (
        <div className="card mt-8 flex items-center justify-between border-primary/30 bg-gradient-to-r from-ice to-sky/50 p-6">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-primary" />
            <div>
              <p className="font-bold text-navy">Administrator tools</p>
              <p className="text-sm text-ink/60">Moderate reports, review verifications and inspect agent logs.</p>
            </div>
          </div>
          <Link to="/dashboard/admin" className="btn-primary">Open Admin Dashboard</Link>
        </div>
      )}
    </div>
  );
}
