import { useEffect, useState } from 'react';
import { ShieldCheck, Bot, Users, FileText, BrainCircuit, Handshake, AlertTriangle, CheckCircle2, XCircle, Eye } from 'lucide-react';
import { supabase, type AgentLog, type Item } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../components/ToastHost';
import { Chip, SkeletonCard, Modal } from '../../components/ui';

interface QueueRow {
  verification_id: string;
  match_id: string;
  assessment_status: string;
  review_status: string;
  lost_item_name: string;
  found_item_name: string;
  confidence_score: number;
  claimant_name: string;
  finder_name: string;
  created_at: string;
}

type Stats = { users: number; items: number; matches: number; verifications: number; recoveries: number; agent_errors: number };

export default function AdminDashboard() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [queue, setQueue] = useState<QueueRow[] | null>(null);
  const [logs, setLogs] = useState<AgentLog[] | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [notAdmin, setNotAdmin] = useState(false);
  const [modItem, setModItem] = useState<Item | null>(null);

  useEffect(() => {
    if (!user || profile === null) return;
    if (profile.role !== 'admin') {
      setNotAdmin(true);
      return;
    }
    (async () => {
      const [{ data: s, error: e1 }, { data: q, error: e2 }, { data: l }, { data: i }] = await Promise.all([
        supabase.rpc('admin_platform_stats'),
        supabase.rpc('admin_verification_queue'),
        supabase.from('agent_logs').select('*').order('created_at', { ascending: false }).limit(40),
        supabase.from('items').select('*, profiles(display_name)').order('created_at', { ascending: false }),
      ]);
      if (e1?.message.includes('Not authorized') || e2?.message.includes('Not authorized')) {
        setNotAdmin(true);
        return;
      }
      setStats((s ?? [])[0] ?? null);
      setQueue((q ?? []) as QueueRow[]);
      setLogs(l ?? []);
      setItems((i ?? []) as unknown as Item[]);
    })();
  }, [user, profile]);

  const moderate = async (status: 'active' | 'removed') => {
    if (!modItem) return;
    const { error } = await supabase.rpc('admin_moderate_item', { p_item_id: modItem.id, p_status: status });
    setModItem(null);
    if (error) {
      showToast('Moderation action failed.', 'error');
      return;
    }
    showToast(status === 'removed' ? 'Report removed from the platform.' : 'Report restored.');
    void (async () => {
      const { data } = await supabase.from('items').select('*, profiles(display_name)').order('created_at', { ascending: false });
      setItems((data ?? []) as unknown as Item[]);
    })();
  };

  const reviewVerification = async (row: QueueRow, approve: boolean) => {
    const { error } = await supabase.rpc('admin_review_verification', {
      p_verification_id: row.verification_id,
      p_approve: approve,
    });
    if (error) {
      showToast('Review action failed.', 'error');
      return;
    }
    showToast(approve ? 'Verification approved and recovery recorded.' : 'Verification rejected.');
    const q = await supabase.rpc('admin_verification_queue');
    setQueue((q.data ?? []) as QueueRow[]);
  };

  if (notAdmin) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-error" />
        <h1 className="mt-4 text-2xl font-extrabold text-navy">Administrators only</h1>
        <p className="mt-2 text-sm text-ink/70">
          This area is restricted. Admin privileges are enforced on the server — they are never
          granted through the interface.
        </p>
      </div>
    );
  }

  const statCards = [
    { label: 'Users', value: stats?.users, icon: Users },
    { label: 'Reports', value: stats?.items, icon: FileText },
    { label: 'Matches', value: stats?.matches, icon: BrainCircuit },
    { label: 'Verifications', value: stats?.verifications, icon: ShieldCheck },
    { label: 'Recoveries', value: stats?.recoveries, icon: Handshake },
    { label: 'Agent Errors', value: stats?.agent_errors, icon: AlertTriangle },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white"><ShieldCheck className="h-5 w-5" /></span>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Admin Dashboard</h1>
          <p className="text-sm text-ink/60">Server-enforced administrator tools.</p>
        </div>
      </div>

      {/* Stats */}
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {statCards.map((c) => (
          <div key={c.label} className="card p-4">
            <c.icon className={`h-5 w-5 ${c.label === 'Agent Errors' && (c.value ?? 0) > 0 ? 'text-error' : 'text-primary'}`} />
            <p className="mt-2 text-xl font-extrabold text-navy">{stats === null ? '—' : c.value}</p>
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink/50">{c.label}</p>
          </div>
        ))}
      </div>

      {/* Verification review */}
      <div className="card mt-8 p-6">
        <h2 className="font-bold text-navy">Verification review queue</h2>
        {queue === null && <div className="mt-4">{[...Array(2)].map((_, i) => <SkeletonCard key={i} />)}</div>}
        {queue && queue.length === 0 && <p className="mt-3 text-sm text-ink/60">No verification requests to review.</p>}
        <div className="mt-4 space-y-3">
          {queue?.map((r) => (
            <div key={r.verification_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-soft/70 p-4">
              <div>
                <p className="text-sm font-bold text-navy">{r.lost_item_name} ↔ {r.found_item_name}</p>
                <p className="mt-0.5 text-xs text-ink/60">
                  {r.claimant_name} → {r.finder_name} · match {r.confidence_score}% ·{' '}
                  <span className="capitalize">{r.assessment_status.replace('_', ' ')}</span> / <span className="capitalize">{r.review_status.replace('_', ' ')}</span>
                </p>
              </div>
              <div className="flex gap-2">
                {r.review_status === 'awaiting_review' && (
                  <>
                    <button className="btn-primary !py-1.5 text-xs" onClick={() => reviewVerification(r, true)}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button className="btn-secondary !py-1.5 text-xs" onClick={() => reviewVerification(r, false)}>
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </>
                )}
                {r.review_status !== 'awaiting_review' && (
                  <Chip cls={r.review_status === 'approved' ? 'bg-success-light text-success' : 'bg-error-light text-error'}>
                    {r.review_status}
                  </Chip>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reports moderation */}
      <div className="card mt-6 p-6">
        <h2 className="font-bold text-navy">All reports</h2>
        {items === null && <div className="mt-4">{[...Array(3)].map((_, i) => <SkeletonCard key={i} />)}</div>}
        <div className="mt-4 space-y-2">
          {items?.map((i) => (
            <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-soft/70 p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                {i.image_urls[0] && <img src={i.image_urls[0]} alt="" className="h-10 w-10 rounded-lg object-cover" />}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-navy">
                    {i.item_name}
                    {i.is_demo && <span className="ml-2 text-[10px] font-bold uppercase text-ink/40">demo</span>}
                  </p>
                  <p className="text-xs text-ink/55 capitalize">
                    {i.report_type} · {i.category} · {i.profiles?.display_name ?? 'Unknown'} ·{' '}
                    <span className={i.status === 'removed' ? 'font-bold text-error' : ''}>{i.status}</span>
                  </p>
                </div>
              </div>
              <button
                className={`btn-ghost !py-1.5 text-xs ${i.status === 'removed' ? 'text-success' : 'text-error'}`}
                onClick={() => setModItem(i)}
              >
                <Eye className="h-3.5 w-3.5" /> {i.status === 'removed' ? 'Restore' : 'Moderate'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Agent logs */}
      <div className="card mt-6 p-6">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" />
          <h2 className="font-bold text-navy">Agent logs</h2>
        </div>
        {logs === null && <div className="mt-4">{[...Array(3)].map((_, i) => <SkeletonCard key={i} />)}</div>}
        {logs && logs.length === 0 && <p className="mt-3 text-sm text-ink/60">No agent runs recorded yet.</p>}
        <div className="mt-4 space-y-2 font-mono text-xs">
          {logs?.map((l) => (
            <div key={l.id} className="flex items-start gap-3 rounded-lg bg-softgrey px-3 py-2">
              <span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${l.status === 'success' ? 'bg-success' : l.status === 'error' ? 'bg-error' : 'bg-warning'}`} />
              <div className="min-w-0">
                <p className="font-bold text-navy">{l.agent_name} <span className="font-normal text-ink/45">[{l.workflow_id}]</span></p>
                <p className="text-ink/70">{l.message}</p>
                <p className="text-ink/40">{new Date(l.created_at).toLocaleString()}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Moderate modal */}
      <Modal open={modItem !== null} onClose={() => setModItem(null)} title="Moderate report">
        {modItem && (
          <>
            <p className="text-sm leading-relaxed text-ink/70">
              Choose an action for “{modItem.item_name}”. Removing hides it from Explore and stops all
              matching, without deleting the record.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              {modItem.status === 'removed' ? (
                <button className="btn-primary" onClick={() => moderate('active')}>Restore Report</button>
              ) : (
                <>
                  <button className="btn-secondary" onClick={() => moderate('active')}>Keep Active</button>
                  <button className="btn-danger" onClick={() => moderate('removed')}>Remove Report</button>
                </>
              )}
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
