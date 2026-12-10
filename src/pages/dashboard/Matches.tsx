import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BrainCircuit, PackageSearch, ShieldCheck, XCircle, RefreshCw, Info } from 'lucide-react';
import { supabase, matchBand, type Match, type Item } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../components/ToastHost';
import { EmptyState, ScoreRing, Chip, SkeletonCard, Modal } from '../../components/ui';

interface EnrichedMatch extends Match {
  lost_item?: Item;
  found_item?: Item;
}

export default function Matches() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [matches, setMatches] = useState<EnrichedMatch[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const [selected, setSelected] = useState<EnrichedMatch | null>(null);
  const [verifying, setVerifying] = useState<EnrichedMatch | null>(null);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('matches')
      .select(`
        *,
        lost_item:items!matches_lost_item_id_fkey(*),
        found_item:items!matches_found_item_id_fkey(*)
      `)
      .order('confidence_score', { ascending: false });
    const list = (data ?? []) as unknown as EnrichedMatch[];
    // Only surface matches the user is party to (RLS already enforces this; belt and braces).
    setMatches(list.filter((m) => m.lost_item?.user_id === user.id || m.found_item?.user_id === user.id));
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const runForAll = async () => {
    if (!user) return;
    setScanning(true);
    const { data: myItems } = await supabase.from('items').select('id').eq('user_id', user.id);
    if (!myItems || myItems.length === 0) {
      setScanning(false);
      showToast('Create a report first — the agents need something to work with.', 'info');
      return;
    }
    await Promise.all(
      myItems.map((i) => supabase.functions.invoke('agents-run', { body: { itemId: i.id } })),
    );
    setScanning(false);
    showToast('Matching complete. Results below are calculated by the engine.');
    void load();
  };

  const dismiss = async (m: EnrichedMatch) => {
    await supabase.from('matches').update({ status: 'dismissed' }).eq('id', m.id);
    setSelected(null);
    showToast('Match dismissed.');
    void load();
  };

  const requestVerification = async (m: EnrichedMatch) => {
    if (!user) return;
    setVerifying(null);
    const lostOwnerId = m.lost_item?.user_id;
    const finderId = m.found_item?.user_id;
    if (user.id !== lostOwnerId) {
      showToast('Only the lost-item owner can request verification.', 'info');
      return;
    }
    const { data: existing } = await supabase
      .from('verifications')
      .select('id')
      .eq('match_id', m.id)
      .maybeSingle();
    if (existing) {
      showToast('A verification already exists for this match.', 'info');
      return;
    }
    const { error } = await supabase.from('verifications').insert({
      match_id: m.id,
      claimant_id: user.id,
      finder_id: finderId,
      assessment_status: 'pending',
      review_status: 'awaiting_review',
      answers: [],
      assessment: { summary: 'Awaiting claimant answers.', consistentCount: 0, inconsistentCount: 0, flagged: false },
    });
    if (error) {
      showToast('Could not start verification. Please try again.', 'error');
      return;
    }
    await supabase.from('matches').update({ status: 'verification' }).eq('id', m.id);
    if (finderId) {
      await supabase.from('notifications').insert({
        user_id: finderId,
        type: 'verification_request',
        message: `Verification requested for your found item “${m.found_item?.item_name}”. Answer the challenge from the match details.`,
        related_item_id: m.found_item_id,
        related_match_id: m.id,
      });
    }
    showToast('Verification requested. The finder has been notified.');
    setSelected(null);
    void load();
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Potential Matches</h1>
          <p className="mt-1 text-sm text-ink/60">
            Every score is calculated by the engine, with its full breakdown. Confidence is not proof of ownership.
          </p>
        </div>
        <button className="btn-primary" onClick={runForAll} disabled={scanning}>
          {scanning ? <RefreshCw className="h-4 w-4 animate-spin" /> : <BrainCircuit className="h-4 w-4" />}
          {scanning ? 'Scanning…' : 'Run Matching Now'}
        </button>
      </div>

      {scanning && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card mt-6 flex items-center gap-4 overflow-hidden p-5">
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-ice">
            <BrainCircuit className="absolute inset-0 m-auto h-6 w-6 text-primary" />
            <div className="absolute inset-x-0 h-0.5 animate-scanline bg-primary/70" />
          </div>
          <div>
            <p className="text-sm font-bold text-navy">Match Detection Agent is running…</p>
            <p className="text-xs text-ink/60">Comparing your reports against opposite-type reports. This performs real database work.</p>
          </div>
        </motion.div>
      )}

      {matches === null && (
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {[...Array(2)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      )}

      {matches && matches.length === 0 && (
        <div className="mt-8">
          <EmptyState
            icon={<BrainCircuit className="h-6 w-6" />}
            title="No matches yet"
            body="Submit a lost and a found report, then run matching. The engine will compare categories, colours, brands, locations and dates."
            action={<Link to="/dashboard/report-lost" className="btn-primary">Create a Report</Link>}
          />
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {matches?.map((m) => {
          const band = matchBand(m.confidence_score);
          return (
            <div key={m.id} className="card p-5 transition hover:shadow-cardHover">
              <div className="flex items-center gap-4">
                <div className="flex -space-x-5">
                  {[m.lost_item, m.found_item].map((it, idx) =>
                    it?.image_urls[0] ? (
                      <img key={idx} src={it.image_urls[0]} alt={it.item_name} className="h-16 w-16 rounded-xl border-2 border-white object-cover shadow-soft" />
                    ) : (
                      <span key={idx} className="flex h-16 w-16 items-center justify-center rounded-xl border-2 border-white bg-ice text-soft shadow-soft"><PackageSearch className="h-6 w-6" /></span>
                    ),
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-navy">
                    {m.lost_item?.item_name} ↔ {m.found_item?.item_name}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Chip cls={band.cls}>{band.label}</Chip>
                    <Chip cls={m.engine === 'gemini' ? 'bg-primary/10 text-deep' : 'bg-softgrey text-ink/60'}>
                      {m.engine === 'gemini' ? 'AI (Gemini)' : 'Rule-based'}
                    </Chip>
                    <Chip cls="bg-softgrey text-ink/60 capitalize">{m.status}</Chip>
                  </div>
                </div>
                <ScoreRing score={m.confidence_score} size={72} />
              </div>
              <div className="mt-4 flex gap-2">
                <button className="btn-primary flex-1 !py-2 text-xs" onClick={() => setSelected(m)}>View Details</button>
                {m.lost_item?.user_id === user?.id && m.status === 'pending' && (
                  <button className="btn-secondary !py-2 text-xs" onClick={() => requestVerification(m)}>
                    <ShieldCheck className="h-3.5 w-3.5" /> Request Verification
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Detail modal */}
      <Modal open={selected !== null} onClose={() => setSelected(null)} title="Match details" wide>
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 items-center gap-4">
              {[selected.lost_item, selected.found_item].map((it, idx) => (
                <div key={idx} className="text-center">
                  <div className="overflow-hidden rounded-xl border border-soft/70">
                    {it?.image_urls[0] ? (
                      <img src={it.image_urls[0]} alt={it.item_name} className="aspect-[4/3] w-full object-cover" />
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center bg-ice text-soft"><PackageSearch className="h-8 w-8" /></div>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-bold text-navy">{idx === 0 ? 'Lost item' : 'Found item'}</p>
                  <p className="truncate text-xs text-ink/60">{it?.item_name}</p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-6 rounded-xl bg-ice/60 p-4">
              <ScoreRing score={selected.confidence_score} size={96} />
              <div>
                <p className={`chip ${matchBand(selected.confidence_score).cls}`}>{matchBand(selected.confidence_score).label}</p>
                <p className="mt-2 text-xs text-ink/60">
                  Engine: {selected.engine === 'gemini' ? 'AI (Gemini)' : 'Rule-based (Gemini not configured or not needed)'}
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold uppercase tracking-wide text-navy">Score breakdown</h4>
              <div className="mt-2 space-y-2">
                {[
                  { label: 'Image similarity', weight: '35%', value: selected.score_breakdown.imageSimilarity },
                  { label: 'Description similarity', weight: '30%', value: selected.score_breakdown.descriptionSimilarity },
                  { label: 'Location similarity', weight: '20%', value: selected.score_breakdown.locationSimilarity },
                  { label: 'Time similarity', weight: '15%', value: selected.score_breakdown.timeSimilarity },
                ].map((row) => (
                  <div key={row.label} className="flex items-center gap-3">
                    <span className="w-44 shrink-0 text-xs font-semibold text-ink/70">{row.label} <span className="text-ink/40">({row.weight})</span></span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-ice">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${row.value}%` }}
                        transition={{ duration: 0.7, ease: 'easeOut' }}
                        className="h-full rounded-full bg-primary"
                      />
                    </div>
                    <span className="w-12 text-right text-xs font-bold text-navy">{Math.round(row.value)}%</span>
                  </div>
                ))}
              </div>
            </div>

            {selected.similar_traits.length > 0 && (
              <div>
                <h4 className="text-sm font-bold uppercase tracking-wide text-navy">Matching characteristics</h4>
                <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-ink/80">
                  {selected.similar_traits.map((t) => <li key={t}>{t}</li>)}
                </ul>
              </div>
            )}

            <div>
              <h4 className="text-sm font-bold uppercase tracking-wide text-navy">Why these may match</h4>
              <p className="mt-2 rounded-xl bg-ice/50 p-4 text-sm leading-relaxed text-deep">{selected.explanation}</p>
            </div>

            <p className="flex items-start gap-2 rounded-xl border border-primary/20 bg-white p-3 text-xs leading-relaxed text-ink/70">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              Match confidence expresses similarity between reports. It does not prove ownership — that
              is exactly what the verification step is for.
            </p>

            <div className="flex justify-end gap-3">
              {selected.status === 'pending' && (
                <button className="btn-ghost text-error hover:bg-error-light" onClick={() => dismiss(selected)}>
                  <XCircle className="h-4 w-4" /> Dismiss
                </button>
              )}
              {selected.lost_item?.user_id === user?.id && selected.status === 'pending' && (
                <button className="btn-primary" onClick={() => requestVerification(selected)}>
                  <ShieldCheck className="h-4 w-4" /> Request Verification
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
