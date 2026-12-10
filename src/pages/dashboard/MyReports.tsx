import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, PackageSearch, Trash2, RefreshCw } from 'lucide-react';
import { supabase, categoryChipCls, statusChipCls, type Item } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../components/ToastHost';
import { EmptyState, Chip, SkeletonCard, Modal } from '../../components/ui';

export default function MyReports() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<Item[] | null>(null);
  const [filter, setFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [confirmItem, setConfirmItem] = useState<Item | null>(null);
  const [rerunning, setRerunning] = useState<string | null>(null);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('items')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setItems(data ?? []);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const rerunAgents = async (item: Item) => {
    setRerunning(item.id);
    const { error } = await supabase.functions.invoke('agents-run', { body: { itemId: item.id } });
    setRerunning(null);
    if (error) showToast('Agent run failed. Check the admin dashboard for logs.', 'error');
    else showToast('Agents re-ran for this report. Check Potential Matches.');
    void load();
  };

  const removeItem = async (item: Item) => {
    const { error } = await supabase.from('items').delete().eq('id', item.id);
    setConfirmItem(null);
    if (error) showToast('Could not remove the report. Please try again.', 'error');
    else {
      showToast('Report removed.');
      void load();
    }
  };

  const filtered = items?.filter((i) => filter === 'all' || i.report_type === filter) ?? [];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">My Reports</h1>
          <p className="mt-1 text-sm text-ink/60">Everything you have reported, and where it stands in the workflow.</p>
        </div>
        <div className="flex gap-1 rounded-xl border border-soft/70 bg-white p-1 shadow-soft">
          {(['all', 'lost', 'found'] as const).map((t) => (
            <button
              key={t}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold capitalize transition ${
                filter === t ? 'bg-primary text-white' : 'text-ink/60 hover:bg-ice'
              }`}
              onClick={() => setFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {items === null && (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      )}

      {items && filtered.length === 0 && (
        <div className="mt-8">
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title="No reports yet"
            body="Your lost and found reports will appear here once you create them."
            action={
              <div className="flex gap-3">
                <Link to="/dashboard/report-lost" className="btn-primary">Report Lost</Link>
                <Link to="/dashboard/report-found" className="btn-secondary">Report Found</Link>
              </div>
            }
          />
        </div>
      )}

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <div key={item.id} className="card group overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-cardHover">
            <Link to={`/items/${item.id}`}>
              <div className="relative h-40 overflow-hidden bg-ice">
                {item.image_urls[0] ? (
                  <img src={item.image_urls[0]} alt={item.item_name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                ) : (
                  <div className="flex h-full items-center justify-center text-soft"><PackageSearch className="h-9 w-9" /></div>
                )}
                <span className={`absolute left-3 top-3 chip ${item.report_type === 'lost' ? 'bg-warning text-white' : 'bg-success text-white'}`}>
                  {item.report_type}
                </span>
              </div>
            </Link>
            <div className="p-5">
              <Link to={`/items/${item.id}`}>
                <h3 className="truncate font-bold text-navy hover:text-primary">{item.item_name}</h3>
              </Link>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Chip cls={categoryChipCls(item.category)}>{item.category}</Chip>
                <Chip cls={statusChipCls(item.status)}>{item.status}</Chip>
              </div>
              <p className="mt-2 text-xs text-ink/60">Stage: <span className="font-semibold capitalize text-deep">{item.workflow_stage}</span> · {item.event_date}</p>
              <div className="mt-4 flex gap-2">
                <button
                  className="btn-secondary flex-1 !px-2 !py-1.5 text-xs"
                  onClick={() => rerunAgents(item)}
                  disabled={rerunning === item.id}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${rerunning === item.id ? 'animate-spin' : ''}`} />
                  Re-run Agents
                </button>
                <button
                  className="btn-ghost !px-2 !py-1.5 text-xs text-error hover:bg-error-light"
                  onClick={() => setConfirmItem(item)}
                  aria-label={`Delete report ${item.item_name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={confirmItem !== null} onClose={() => setConfirmItem(null)} title="Remove this report?">
        <p className="text-sm leading-relaxed text-ink/70">
          “{confirmItem?.item_name}” will be permanently removed, along with its matches, notifications
          and recovery data. This cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button className="btn-secondary" onClick={() => setConfirmItem(null)}>Cancel</button>
          <button className="btn-danger" onClick={() => confirmItem && removeItem(confirmItem)}>Remove Report</button>
        </div>
      </Modal>
    </div>
  );
}
