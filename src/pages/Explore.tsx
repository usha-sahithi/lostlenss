import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Calendar, ArrowUpDown, PackageSearch } from 'lucide-react';
import { supabase, CATEGORIES, categoryChipCls, type Item } from '../lib/supabase';
import { SkeletonCard, EmptyState, Chip } from '../components/ui';

type SortKey = 'newest' | 'oldest' | 'name';

export default function Explore() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [type, setType] = useState<'all' | 'lost' | 'found'>('all');
  const [location, setLocation] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [sort, setSort] = useState<SortKey>('newest');

  useEffect(() => {
    (async () => {
      const { data, error: err } = await supabase
        .from('items')
        .select('*')
        .neq('status', 'removed')
        .order('created_at', { ascending: false });
      if (err) setError('Could not load items. Please try again.');
      else setItems(data ?? []);
    })();
  }, []);

  const filtered = useMemo(() => {
    if (!items) return [];
    let list = items.filter((i) => {
      if (q && !`${i.item_name} ${i.description}`.toLowerCase().includes(q.toLowerCase())) return false;
      if (category !== 'all' && i.category !== category) return false;
      if (type !== 'all' && i.report_type !== type) return false;
      if (location && !i.location.toLowerCase().includes(location.toLowerCase())) return false;
      if (dateFrom && i.event_date < dateFrom) return false;
      return true;
    });
    if (sort === 'oldest') list = [...list].sort((a, b) => a.event_date.localeCompare(b.event_date));
    if (sort === 'name') list = [...list].sort((a, b) => a.item_name.localeCompare(b.item_name));
    if (sort === 'newest') list = [...list].sort((a, b) => b.event_date.localeCompare(a.event_date));
    return list;
  }, [items, q, category, type, location, dateFrom, sort]);

  return (
    <div className="bg-softgrey/60">
      <section className="bg-gradient-to-b from-ice to-white py-12 text-center">
        <div className="mx-auto max-w-2xl px-4">
          <span className="chip bg-white text-deep shadow-soft">Explore</span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
            Browse lost &amp; found items
          </h1>
          <p className="mt-2 text-sm text-ink/60">
            Private identifying details are never shown here. Sign in to see matches for your own reports.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        {/* Filters */}
        <div className="card mb-8 p-5">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label" htmlFor="explore-q">Search</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                <input id="explore-q" className="input pl-9" placeholder="Search items…" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="explore-cat">Category</label>
              <select id="explore-cat" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="explore-type">Type</label>
              <select id="explore-type" className="input" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
                <option value="all">Lost &amp; Found</option>
                <option value="lost">Lost only</option>
                <option value="found">Found only</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="explore-loc">Location</label>
              <input id="explore-loc" className="input" placeholder="e.g. Station" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="explore-date">From date</label>
              <input id="explore-date" type="date" className="input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="explore-sort">Sort</label>
              <div className="relative">
                <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                <select id="explore-sort" className="input pl-9" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="name">Name (A–Z)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {error && <p className="mb-6 rounded-xl bg-error-light px-4 py-3 text-sm font-medium text-error">{error}</p>}

        {!items && !error && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        )}

        {items && filtered.length === 0 && (
          <EmptyState
            icon={<PackageSearch className="h-6 w-6" />}
            title="No items match your filters"
            body="Try a broader search, or be the first to report this item."
            action={<Link to="/dashboard/report-lost" className="btn-primary">Report an Item</Link>}
          />
        )}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Link
              key={item.id}
              to={`/items/${item.id}`}
              className="card group overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-cardHover"
            >
              <div className="relative h-44 overflow-hidden bg-ice">
                {item.image_urls[0] ? (
                  <img
                    src={item.image_urls[0]}
                    alt={item.item_name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-soft"><PackageSearch className="h-10 w-10" /></div>
                )}
                <span
                  className={`absolute left-3 top-3 chip ${
                    item.report_type === 'lost' ? 'bg-warning text-white' : 'bg-success text-white'
                  }`}
                >
                  {item.report_type === 'lost' ? 'Lost' : 'Found'}
                </span>
                {item.is_demo && (
                  <span className="absolute right-3 top-3 chip bg-white/90 text-ink/70">Demo data</span>
                )}
              </div>
              <div className="p-5">
                <h3 className="truncate font-bold text-navy">{item.item_name}</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Chip cls={categoryChipCls(item.category)}>{item.category}</Chip>
                  {item.colour && <Chip>{item.colour}</Chip>}
                </div>
                <div className="mt-3 space-y-1 text-xs text-ink/60">
                  <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-primary" /> {item.location}</p>
                  <p className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-primary" /> {item.event_date}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary transition group-hover:gap-2">
                  View Details <span aria-hidden>→</span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
