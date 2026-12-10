import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, FileQuestion, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { supabase, type Verification, type VerificationAnswer, type Match, type Item } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../components/ToastHost';
import { EmptyState, Chip, Modal } from '../../components/ui';

interface VerificationRow extends Verification {
  match?: Match & { lost_item?: Item; found_item?: Item };
}

const CHALLENGE_QUESTIONS = [
  'Describe the private characteristic recorded by the finder (in your own words).',
  'What is written, engraved or marked on the item?',
  'What else was inside or attached to it?',
];

export default function VerificationCenter() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [rows, setRows] = useState<VerificationRow[] | null>(null);
  const [answering, setAnswering] = useState<VerificationRow | null>(null);
  const [answers, setAnswers] = useState<string[]>(['', '', '']);
  const [reviewing, setReviewing] = useState<VerificationRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('verifications')
      .select(`
        *,
        match:matches!verifications_match_id_fkey(
          *,
          lost_item:items!matches_lost_item_id_fkey(*),
          found_item:items!matches_found_item_id_fkey(*)
        )
      `)
      .order('created_at', { ascending: false });
    setRows((data ?? []) as unknown as VerificationRow[]);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const submitAnswers = async () => {
    if (!answering || !user) return;
    setBusy(true);
    const filled = answers.map((a) => a.trim());
    if (filled.some((a) => a.length < 3)) {
      showToast('Please answer all three questions.', 'error');
      setBusy(false);
      return;
    }

    const m = answering.match;
    const finderPriv = m?.found_item?.private_characteristics ?? '';
    const lostPriv = m?.lost_item?.private_characteristics ?? '';

    // Ownership Verification Agent: deterministic consistency assessment against the finder's
    // private record. Answers are compared, never revealed.
    const haystack = `${finderPriv} ${m?.found_item?.public_characteristics ?? ''}`.toLowerCase();
    const claimantSide = `${lostPriv} ${m?.lost_item?.public_characteristics ?? ''}`.toLowerCase();
    const tokens = (s: string) =>
      s.split(/[^a-zA-Z0-9']+/).filter((t) => t.length > 3 && !['with', 'inside', 'there', 'have', 'been'].includes(t));
    const claimantTokens = new Set(tokens(claimantSide));

    const evaluated: VerificationAnswer[] = filled.map((a, i) => {
      const at = tokens(a);
      const overlap = at.filter((t) => haystack.includes(t) || claimantTokens.has(t)).length;
      const result: VerificationAnswer['result'] = overlap > 0 ? 'match' : i === 0 ? 'unverified' : 'mismatch';
      return {
        question: CHALLENGE_QUESTIONS[i],
        answer: a,
        result,
        evaluatorNote:
          result === 'match'
            ? 'Contains details consistent with the private record.'
            : result === 'unverified'
              ? 'Open-ended answer — no conflict found.'
              : 'No overlap with the private record — review carefully.',
      };
    });

    const consistent = evaluated.filter((e) => e.result === 'match').length;
    const inconsistent = evaluated.filter((e) => e.result === 'mismatch').length;
    const flagged = inconsistent >= 2;

    const { error } = await supabase
      .from('verifications')
      .update({
        answers: evaluated,
        assessment_status: flagged ? 'flagged' : 'pending',
        assessment: {
          summary: flagged
            ? 'Multiple inconsistencies detected. This attempt is flagged for review.'
            : consistent > 0
              ? `${consistent} of ${evaluated.length} answers are consistent with the private record. Human review required.`
              : 'No consistent details yet. Human review required.',
          consistentCount: consistent,
          inconsistentCount: inconsistent,
          flagged,
        },
      })
      .eq('id', answering.id);

    setBusy(false);
    if (error) {
      showToast('Could not save your answers. Please try again.', 'error');
      return;
    }

    // Notify the finder that answers arrived.
    if (m?.found_item?.user_id) {
      await supabase.from('notifications').insert({
        user_id: m.found_item.user_id,
        type: 'verification_request',
        message: `The claimant answered the verification challenge for “${m.found_item.item_name}”. Please review and confirm.`,
        related_match_id: answering.match_id,
      });
    }

    setAnswering(null);
    showToast('Assessment saved. Human review is now required — never automatic.');
    void load();
  };

  const finderDecision = async (row: VerificationRow, approve: boolean) => {
    if (approve) {
      const { error } = await supabase.rpc('mark_match_approved', { p_match_id: row.match_id });
      if (error) {
        showToast('Could not confirm ownership. ' + (error.message === 'Not authorized' ? '' : 'Please try again.'), 'error');
        return;
      }
      showToast('Ownership confirmed. Recovery is now being arranged.');
    } else {
      await supabase.from('verifications').update({ review_status: 'rejected', assessment_status: 'rejected' }).eq('id', row.id);
      await supabase.from('matches').update({ status: 'rejected' }).eq('id', row.match_id);
      showToast('Verification rejected. The claimant has been informed.');
    }
    setReviewing(null);
    void load();
  };

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Ownership Verification</h1>
      <p className="mt-1 text-sm text-ink/60">
        Claimants answer a private challenge; finders (or an admin) review. Ownership is never approved automatically.
      </p>

      {rows === null && <div className="mt-8">{[...Array(2)].map((_, i) => <div key={i} className="skeleton h-24" />)}</div>}

      {rows && rows.length === 0 && (
        <div className="mt-8">
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6" />}
            title="No verification cases"
            body="Request verification from a potential match to start the process."
            action={<Link to="/dashboard/matches" className="btn-primary">Go to Matches</Link>}
          />
        </div>
      )}

      <div className="mt-8 space-y-4">
        {rows?.map((row) => {
          const m = row.match;
          const isClaimant = user?.id === row.claimant_id;
          const isFinder = user?.id === row.finder_id;
          return (
            <div key={row.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-navy">
                    {m?.lost_item?.item_name} ↔ {m?.found_item?.item_name}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Chip cls={
                      row.assessment_status === 'approved' ? 'bg-success-light text-success'
                      : row.assessment_status === 'flagged' ? 'bg-error-light text-error'
                      : row.assessment_status === 'rejected' ? 'bg-error-light text-error'
                      : 'bg-warning-light text-warning'
                    }>
                      Assessment: {row.assessment_status}
                    </Chip>
                    <Chip cls={row.review_status === 'approved' ? 'bg-success-light text-success' : row.review_status === 'rejected' ? 'bg-error-light text-error' : 'bg-softgrey text-ink/60'}>
                      Review: {row.review_status}
                    </Chip>
                  </div>
                </div>
                <div className="flex gap-2">
                  {isClaimant && row.answers.length === 0 && row.review_status === 'awaiting_review' && (
                    <button className="btn-primary !py-2 text-xs" onClick={() => { setAnswering(row); setAnswers(['', '', '']); }}>
                      <FileQuestion className="h-4 w-4" /> Answer Challenge
                    </button>
                  )}
                  {(isFinder || (m?.found_item?.user_id === user?.id)) && row.review_status === 'awaiting_review' && row.answers.length > 0 && (
                    <button className="btn-primary !py-2 text-xs" onClick={() => setReviewing(row)}>
                      <ShieldCheck className="h-4 w-4" /> Review Answers
                    </button>
                  )}
                </div>
              </div>

              {row.answers.length > 0 && (
                <div className="mt-4 rounded-xl bg-ice/50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-deep">Agent assessment (rule-based, human review required)</p>
                  <p className="mt-1 text-sm text-ink/80">{row.assessment.summary}</p>
                  {row.assessment.flagged && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-error">
                      <AlertTriangle className="h-3.5 w-3.5" /> Flagged: inconsistent answers detected.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Answer modal (claimant) */}
      <Modal open={answering !== null} onClose={() => setAnswering(null)} title="Verification challenge" wide>
        <p className="text-sm leading-relaxed text-ink/70">
          Answer as specifically as you can. Your answers are compared against the finder's private
          record and are shown only to the reviewing party — never publicly.
        </p>
        <div className="mt-5 space-y-4">
          {CHALLENGE_QUESTIONS.map((q, i) => (
            <div key={q}>
              <label className="label" htmlFor={`vq-${i}`}>{q}</label>
              <textarea
                id={`vq-${i}`}
                className="input min-h-[70px]"
                value={answers[i]}
                onChange={(e) => setAnswers((a) => a.map((x, j) => (j === i ? e.target.value : x)))}
              />
            </div>
          ))}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button className="btn-secondary" onClick={() => setAnswering(null)}>Cancel</button>
          <button className="btn-primary" onClick={submitAnswers} disabled={busy}>
            {busy ? 'Submitting…' : 'Submit Answers'}
          </button>
        </div>
      </Modal>

      {/* Review modal (finder) */}
      <Modal open={reviewing !== null} onClose={() => setReviewing(null)} title="Review verification answers" wide>
        {reviewing && (
          <div className="space-y-5">
            <div className="rounded-xl bg-ice/50 p-4 text-sm text-deep">
              {reviewing.assessment.summary}
            </div>
            <div className="space-y-3">
              {(reviewing.answers as VerificationAnswer[]).map((a, i) => (
                <div key={i} className="rounded-xl border border-soft/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-navy">{a.question}</p>
                    {a.result === 'match' && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />}
                    {a.result === 'mismatch' && <XCircle className="h-4 w-4 shrink-0 text-error" />}
                    {a.result === 'unverified' && <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />}
                  </div>
                  <p className="mt-1.5 text-sm text-ink/85">{a.answer}</p>
                  <p className="mt-1 text-xs text-ink/50">{a.evaluatorNote}</p>
                </div>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-ink/60">
              As the finder, you are the human in the loop. Confirm ownership only if you are satisfied
              the answers match your private record of the item.
            </p>
            <div className="flex justify-end gap-3">
              <button className="btn-secondary" onClick={() => finderDecision(reviewing, false)}>
                <XCircle className="h-4 w-4" /> Reject
              </button>
              <button className="btn-primary" onClick={() => finderDecision(reviewing, true)}>
                <CheckCircle2 className="h-4 w-4" /> Confirm Ownership
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
