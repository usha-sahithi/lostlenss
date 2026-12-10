import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, BrainCircuit, ShieldCheck, Handshake, RefreshCw, FileText } from 'lucide-react';
import { supabase, type AppNotification } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { EmptyState } from '../../components/ui';

const typeIcon: Record<AppNotification['type'], typeof Bell> = {
  potential_match: BrainCircuit,
  verification_request: ShieldCheck,
  verification_update: ShieldCheck,
  recovery_update: Handshake,
  report_status: FileText,
};

const typeLabel: Record<AppNotification['type'], string> = {
  potential_match: 'Potential Match',
  verification_request: 'Verification Request',
  verification_update: 'Verification Update',
  recovery_update: 'Recovery Update',
  report_status: 'Report Status',
};

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export default function Notifications() {
  const { user } = useAuth();
  const [items, setItems] = useState<AppNotification[] | null>(null);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setItems(data ?? []);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const markRead = async (n: AppNotification) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', n.id);
    void load();
  };

  const markAll = async () => {
    if (!user) return;
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id);
    void load();
  };

  const unread = items?.filter((n) => !n.is_read).length ?? 0;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Notifications</h1>
          <p className="mt-1 text-sm text-ink/60">
            {unread > 0 ? `${unread} unread notification${unread === 1 ? '' : 's'}.` : 'You are all caught up.'}
          </p>
        </div>
        <button className="btn-secondary" onClick={markAll} disabled={unread === 0}>
          <CheckCheck className="h-4 w-4" /> Mark all as read
        </button>
      </div>

      {items === null && <div className="mt-8 space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-20" />)}</div>}

      {items && items.length === 0 && (
        <div className="mt-8">
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="No notifications yet"
            body="Match alerts, verification requests and recovery updates will appear here."
          />
        </div>
      )}

      <div className="mt-8 space-y-3">
        {items?.map((n) => {
          const Icon = typeIcon[n.type];
          const href = n.related_match_id
            ? '/dashboard/matches'
            : n.related_item_id
              ? `/items/${n.related_item_id}`
              : '/dashboard';
          return (
            <div
              key={n.id}
              className={`card flex items-start gap-4 p-4 transition ${n.is_read ? 'opacity-70' : 'border-primary/30'}`}
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${n.is_read ? 'bg-softgrey text-ink/40' : 'bg-ice text-primary'}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-primary">{typeLabel[n.type]}</span>
                  {!n.is_read && <span className="h-2 w-2 rounded-full bg-error" />}
                </div>
                <p className="mt-0.5 text-sm leading-relaxed text-ink/85">{n.message}</p>
                <div className="mt-2 flex items-center gap-4 text-xs">
                  <span className="text-ink/45">{timeAgo(n.created_at)}</span>
                  <Link to={href} className="font-semibold text-primary hover:underline">View related item</Link>
                  {!n.is_read && (
                    <button className="inline-flex items-center gap-1 font-semibold text-ink/60 hover:text-primary" onClick={() => markRead(n)}>
                      <RefreshCw className="h-3 w-3" /> Mark as read
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
