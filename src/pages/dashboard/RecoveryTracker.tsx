import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Route, PackageSearch, ArrowRight } from 'lucide-react';
import { supabase, type Match, type Item, type Recovery, type TimelineEvent } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { EmptyState } from '../../components/ui';

const STAGES = [
  { key: 'submitted', label: 'Report Submitted' },
  { key: 'analyzed', label: 'Under Analysis' },
  { key: 'matched', label: 'Potential Match Found' },
  { key: 'verification', label: 'Verification Requested' },
  { key: 'review', label: 'Verification Under Review' },
  { key: 'confirmed', label: 'Ownership Confirmed' },
  { key: 'arranged', label: 'Recovery Arranged' },
  { key: 'recovered', label: 'Recovered' },
];

interface TrackedCase {
  match: Match;
  item: Item;
  recovery: Recovery | null;
}

function stageIndex(item: Item, recovery: Recovery | null): number {
  if (item.status === 'recovered') return 7;
  if (recovery) {
    if (recovery.status === 'handed_over' || recovery.status === 'recovered') return 7;
    if (recovery.status === 'handover_scheduled') return 6;
    if (recovery.status === 'arranging') return 6;
  }
  if (item.status === 'verification') return 3;
  if (item.workflow_stage === 'matched') return 2;
  if (item.workflow_stage === 'analyzed') return 1;
  return 0;
}

function nextAction(idx: number, reviewApproved: boolean): string {
  switch (idx) {
    case 0: return 'Wait for the Report Analysis Agent, or re-run it from My Reports.';
    case 1: return 'Analysis in progress — check Potential Matches shortly.';
    case 2: return 'Request ownership verification from the match details.';
    case 3: return reviewApproved ? 'Awaiting recovery arrangement.' : 'Complete the verification challenge.';
    case 4: return 'A reviewer must approve or reject the verification.';
    case 5: return 'Arrange the handover with the other party.';
    case 6: return 'Confirm the handover once the item is physically returned.';
    default: return 'Nothing left to do — enjoy the reunion.';
  }
}

export default function RecoveryTracker() {
  const { user } = useAuth();
  const [cases, setCases] = useState<TrackedCase[] | null>(null);

  useEffect(() => {
    (async () => {
      if (!user) return;
      const { data: matches } = await supabase
        .from('matches')
        .select(`
          *,
          lost_item:items!matches_lost_item_id_fkey(*),
          found_item:items!matches_found_item_id_fkey(*)
        `)
        .neq('status', 'dismissed');
      const list = (matches ?? []) as unknown as (Match & { lost_item: Item; found_item: Item })[];
      const mine = list.filter((m) => m.lost_item?.user_id === user.id || m.found_item?.user_id === user.id);

      const { data: recs } = await supabase.from('recoveries').select('*');
      const recList = (recs ?? []) as Recovery[];

      setCases(
        mine.map((m) => ({
          match: m,
          item: m.lost_item?.user_id === user.id ? m.lost_item : m.found_item,
          recovery: recList.find((r) => r.match_id === m.id) ?? null,
        })),
      );
    })();
  }, [user]);

  const timelineFor = useMemo(
    () => (c: TrackedCase): { label: string; at: string | null }[] => {
      const events = (c.recovery?.timeline ?? []) as TimelineEvent[];
      const created = c.match.created_at;
      return STAGES.map((s, i) => {
        if (s.key === 'submitted') return { label: s.label, at: c.item.created_at };
        if (s.key === 'analyzed') return { label: s.label, at: c.item.workflow_stage !== 'submitted' ? c.item.updated_at : null };
        if (s.key === 'matched') return { label: s.label, at: c.item.workflow_stage === 'submitted' ? null : created };
        if (s.key === 'verification') return { label: s.label, at: c.item.status === 'verification' || events.length > 0 ? created : null };
        if (s.key === 'review') return { label: s.label, at: null };
        if (s.key === 'confirmed' || s.key === 'arranged' || s.key === 'recovered') {
          const ev = events[events.length - 1];
          const reached = c.item.status === 'recovered' || (c.recovery !== null && i <= stageIndex(c.item, c.recovery) + 1);
          return { label: s.label, at: reached ? ev?.at ?? c.recovery?.updated_at ?? null : null };
        }
        return { label: s.label, at: null };
      });
    },
    [],
  );

  return (
    <div className="mx-auto max-w-6xl">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Recovery Tracker</h1>
        <p className="mt-1 text-sm text-ink/60">
          Every active case, from first report to confirmed reunion.
        </p>
      </div>

      {cases === null && <div className="mt-8">{[...Array(2)].map((_, i) => <div key={i} className="skeleton h-48" />)}</div>}

      {cases && cases.length === 0 && (
        <div className="mt-8">
          <EmptyState
            icon={<Route className="h-6 w-6" />}
            title="Nothing to track yet"
            body="Once a match reaches verification and recovery, its journey appears here."
            action={<Link to="/dashboard/matches" className="btn-primary">Check Potential Matches</Link>}
          />
        </div>
      )}

      <div className="mt-8 space-y-8">
        {cases?.map((c) => {
          const idx = stageIndex(c.item, c.recovery);
          const reviewApproved = c.match.status === 'approved' || c.match.status === 'recovered';
          const timeline = timelineFor(c);
          const active = STAGES[idx];
          return (
            <div key={c.match.id} className="card p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {c.item.image_urls[0] ? (
                    <img src={c.item.image_urls[0]} alt="" className="h-12 w-12 rounded-xl object-cover" />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-ice text-soft"><PackageSearch className="h-5 w-5" /></span>
                  )}
                  <div>
                    <p className="font-bold text-navy">{c.item.item_name}</p>
                    <p className="text-xs text-ink/60 capitalize">{c.item.report_type} report · match {c.match.confidence_score}%</p>
                  </div>
                </div>
                <p className="rounded-xl bg-ice/70 px-3.5 py-2 text-xs font-semibold text-deep">
                  <span className="font-bold">Next:</span> {nextAction(idx, reviewApproved)}
                </p>
              </div>

              {/* Desktop horizontal timeline */}
              <div className="mt-8 hidden lg:block">
                <div className="relative flex items-start justify-between">
                  <div className="absolute left-0 right-0 top-[13px] h-1 rounded bg-ice" />
                  <motion.div
                    className="absolute left-0 top-[13px] h-1 rounded bg-primary"
                    initial={{ width: 0 }}
                    whileInView={{ width: `${(idx / (STAGES.length - 1)) * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                  />
                  {STAGES.map((s, i) => (
                    <div key={s.key} className="relative z-10 flex w-24 flex-col items-center text-center">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full border-4 border-white text-[10px] font-extrabold shadow-soft ${
                          i < idx ? 'bg-success text-white' : i === idx ? 'bg-primary text-white' : 'bg-soft text-ink/40'
                        }`}
                      >
                        {i < idx ? '✓' : i + 1}
                      </span>
                      <span className={`mt-2 text-[11px] font-semibold leading-tight ${i <= idx ? 'text-navy' : 'text-ink/40'}`}>{s.label}</span>
                      {timeline[i].at && <span className="text-[10px] text-ink/45">{new Date(timeline[i].at!).toLocaleDateString()}</span>}
                    </div>
                  ))}
                </div>
              </div>

              {/* Mobile vertical timeline */}
              <div className="mt-6 lg:hidden">
                <ol className="relative space-y-5 border-l-2 border-ice pl-6">
                  {STAGES.map((s, i) => (
                    <li key={s.key} className="relative">
                      <span
                        className={`absolute -left-[31px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-4 border-white text-[9px] font-extrabold ${
                          i < idx ? 'bg-success text-white' : i === idx ? 'bg-primary text-white' : 'bg-soft text-ink/40'
                        }`}
                      >
                        {i < idx ? '✓' : i + 1}
                      </span>
                      <p className={`text-sm font-semibold ${i <= idx ? 'text-navy' : 'text-ink/40'}`}>{s.label}</p>
                      {timeline[i].at && <p className="text-xs text-ink/45">{new Date(timeline[i].at!).toLocaleString()}</p>}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-6 flex justify-end">
                <Link to="/dashboard/matches" className="btn-ghost text-sm">
                  Open case <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
