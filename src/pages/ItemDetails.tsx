import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Calendar, Clock, ShieldCheck, CopyPlus, PackageSearch, User } from 'lucide-react';
import { supabase, categoryChipCls, statusChipCls, matchBand, type Item, type Match } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Chip, ScoreRing, Spinner } from '../components/ui';

export default function ItemDetails() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [item, setItem] = useState<Item | null>(null);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data: itemData } = await supabase
        .from('items')
        .select('*, profiles(display_name)')
        .eq('id', id)
        .maybeSingle();

      if (!itemData) {
        setItem(null);
        setLoading(false);
        return;
      }
      // Hide finder-only secret columns from anyone but the owner.
      const own = user?.id === itemData.user_id;
      const safe: Item = own
        ? (itemData as Item)
        : { ...(itemData as Item), private_characteristics: null, finder_contact: null };
      setItem(safe);

      if (own) {
        const col = itemData.report_type === 'lost' ? 'lost_item_id' : 'found_item_id';
        const other = itemData.report_type === 'lost' ? 'found_item' : 'lost_item';
        const { data: matchData } = await supabase
          .from('matches')
          .select(`*, ${other}:items!matches_${col}_fkey(*)`)
          .eq(col, id)
          .order('confidence_score', { ascending: false });
        const mapped = (matchData ?? []).map((m: Record<string, unknown>) => ({
          ...(m as unknown as Match),
          lost_item: col === 'lost_item_id' ? (m[other] as Item) : (itemData as Item),
          found_item: col === 'found_item_id' ? (m[other] as Item) : (itemData as Item),
        }));
        setMatches(mapped as Match[]);
      } else {
        setMatches(null);
      }
      setLoading(false);
    })();
  }, [id, user]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8 text-primary" />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <PackageSearch className="mx-auto h-10 w-10 text-soft" />
        <h1 className="mt-4 text-2xl font-extrabold text-navy">Item not found</h1>
        <p className="mt-2 text-sm text-ink/70">This report may have been removed.</p>
        <Link to="/explore" className="btn-primary mt-6">Back to Explore</Link>
      </div>
    );
  }

  const own = user?.id === item.user_id;

  return (
    <div className="bg-softgrey/60">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <button onClick={() => navigate(-1)} className="btn-ghost mb-6 -ml-3">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <div className="grid gap-8 lg:grid-cols-5">
          {/* Image */}
          <div className="lg:col-span-2">
            <div className="card overflow-hidden">
              {item.image_urls[0] ? (
                <img src={item.image_urls[0]} alt={item.item_name} className="aspect-[4/3] w-full object-cover" />
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center bg-ice text-soft">
                  <PackageSearch className="h-12 w-12" />
                </div>
              )}
              {item.image_urls.slice(1).map((u, i) => (
                <img key={i} src={u} alt={`${item.item_name} photo ${i + 2}`} className="aspect-[4/3] w-full object-cover border-t border-soft/60" />
              ))}
            </div>
            {own && item.private_characteristics && (
              <div className="card mt-4 border-warning/40 bg-warning-light/40 p-5">
                <h3 className="text-sm font-bold text-navy">Private characteristics (only you see this)</h3>
                <p className="mt-2 text-sm text-ink/80">{item.private_characteristics}</p>
              </div>
            )}
          </div>

          {/* Details */}
          <div className="lg:col-span-3">
            <div className="card p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <Chip cls={item.report_type === 'lost' ? 'bg-warning text-white' : 'bg-success text-white'}>
                  {item.report_type === 'lost' ? 'Lost' : 'Found'}
                </Chip>
                <Chip cls={categoryChipCls(item.category)}>{item.category}</Chip>
                <Chip cls={statusChipCls(item.status)}>{item.status}</Chip>
                {item.is_demo && <Chip cls="bg-softgrey text-ink/60">Demo data</Chip>}
              </div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">{item.item_name}</h1>

              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 text-sm text-ink/80">
                  <MapPin className="h-4 w-4 shrink-0 text-primary" /> <span>{item.location}</span>
                </div>
                <div className="flex items-center gap-2.5 text-sm text-ink/80">
                  <Calendar className="h-4 w-4 shrink-0 text-primary" /> {item.report_type === 'lost' ? 'Date lost' : 'Date found'}: {item.event_date}
                </div>
                {item.event_time && (
                  <div className="flex items-center gap-2.5 text-sm text-ink/80">
                    <Clock className="h-4 w-4 shrink-0 text-primary" /> Approx. time: {item.event_time}
                  </div>
                )}
                {item.profiles?.display_name && (
                  <div className="flex items-center gap-2.5 text-sm text-ink/80">
                    <User className="h-4 w-4 shrink-0 text-primary" /> Reported by {item.profiles.display_name}
                  </div>
                )}
              </dl>

              <div className="mt-6">
                <h2 className="text-sm font-bold uppercase tracking-wide text-navy">Description</h2>
                <p className="mt-2 leading-relaxed text-ink/80">{item.description}</p>
              </div>

              {(item.colour || item.brand || item.public_characteristics) && (
                <div className="mt-6">
                  <h2 className="text-sm font-bold uppercase tracking-wide text-navy">Visible characteristics</h2>
                  <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-ink/80">
                    {item.colour && <li>Colour: {item.colour}</li>}
                    {item.brand && <li>Brand: {item.brand}</li>}
                    {item.public_characteristics && <li>{item.public_characteristics}</li>}
                  </ul>
                </div>
              )}

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to={item.report_type === 'lost' ? '/dashboard/report-found' : '/dashboard/report-lost'}
                  className="btn-primary"
                >
                  <CopyPlus className="h-4 w-4" /> Report {item.report_type === 'lost' ? 'a Similar Found' : 'a Similar Lost'} Item
                </Link>
                {own && item.report_type === 'lost' && (
                  <Link to="/dashboard/matches" className="btn-secondary"><ShieldCheck className="h-4 w-4" /> Request Verification</Link>
                )}
                <Link to="/explore" className="btn-ghost border border-soft/60">Return to Explore</Link>
              </div>

              <p className="mt-6 rounded-xl bg-ice/60 px-4 py-3 text-xs leading-relaxed text-deep">
                Match confidence shown anywhere on LOSTLENS expresses similarity between reports. It is
                not, by itself, proof of ownership — that is what verification is for.
              </p>
            </div>

            {/* Matches (owner only) */}
            {own && (
              <div className="card mt-6 p-6 sm:p-8">
                <h2 className="text-lg font-bold text-navy">Potential matches for this item</h2>
                {matches === null && <p className="mt-3 text-sm text-ink/60">Loading…</p>}
                {matches && matches.length === 0 && (
                  <p className="mt-3 text-sm text-ink/60">
                    No matches yet. The Match Detection Agent runs when opposite-type reports arrive —
                    you can also trigger it from your dashboard.
                  </p>
                )}
                <div className="mt-4 space-y-4">
                  {matches?.map((m) => {
                    const other = item.report_type === 'lost' ? m.found_item : m.lost_item;
                    const band = matchBand(m.confidence_score);
                    return (
                      <Link key={m.id} to="/dashboard/matches" className="flex items-center gap-4 rounded-xl border border-soft/60 p-4 transition hover:border-primary/40 hover:bg-ice/40">
                        {other?.image_urls[0] && (
                          <img src={other.image_urls[0]} alt={other.item_name} className="h-14 w-14 rounded-lg object-cover" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-navy">{other?.item_name}</p>
                          <span className={`chip mt-1 ${band.cls}`}>{band.label}</span>
                        </div>
                        <span className="text-lg font-extrabold text-primary">{m.confidence_score}%</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
