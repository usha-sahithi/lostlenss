import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send } from 'lucide-react';
import { supabase, CATEGORIES, type ReportType, type Item } from '../../lib/supabase';
import { useToast } from '../../components/ToastHost';
import ImageUploader from '../../components/ImageUploader';
import { FieldError, Spinner } from '../../components/ui';

interface FormState {
  itemName: string;
  category: string;
  description: string;
  colour: string;
  brand: string;
  publicCharacteristics: string;
  privateCharacteristics: string;
  additionalObservations: string;
  location: string;
  date: string;
  time: string;
  contactPreference: string;
}

const initialState: FormState = {
  itemName: '',
  category: '',
  description: '',
  colour: '',
  brand: '',
  publicCharacteristics: '',
  privateCharacteristics: '',
  additionalObservations: '',
  location: '',
  date: '',
  time: '',
  contactPreference: 'platform',
};

export default function ReportForm({ reportType }: { reportType: ReportType }) {
  const isLost = reportType === 'lost';
  const [form, setForm] = useState<FormState>(initialState);
  const [images, setImages] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (form.itemName.trim().length < 3) errs.itemName = 'Item name must be at least 3 characters.';
    if (!form.category) errs.category = 'Please choose a category.';
    if (form.description.trim().length < 20) errs.description = 'Please describe the item in at least 20 characters — detail drives matching quality.';
    if (form.location.trim().length < 3) errs.location = 'Please give an approximate location.';
    if (!form.date) errs.date = isLost ? 'Please enter the date the item was lost.' : 'Please enter the date the item was found.';
    if (!isLost && form.privateCharacteristics.trim().length < 10) errs.privateCharacteristics = 'Finders: please record at least one private identifying detail (it stays sealed until verification).';
    if (form.time && !/^\d{1,2}:\d{2}$/.test(form.time)) errs.time = 'Use a 24-hour time like 18:30, or leave blank.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (!validate()) return;
    setBusy(true);

    const payload = {
      report_type: reportType,
      item_name: form.itemName.trim(),
      category: form.category,
      description: form.description.trim(),
      colour: form.colour.trim() || null,
      brand: form.brand.trim() || null,
      public_characteristics:
        [form.publicCharacteristics.trim(), form.additionalObservations.trim()].filter(Boolean).join(' ') || null,
      private_characteristics: form.privateCharacteristics.trim() || null,
      location: form.location.trim(),
      event_date: form.date,
      event_time: form.time || null,
      contact_preference: form.contactPreference,
      image_urls: images,
      status: 'active' as const,
      workflow_stage: 'submitted' as const,
    };

    const { data, error: insertErr } = await supabase.from('items').insert(payload).select('id').maybeSingle();

    if (insertErr || !data) {
      // Surface the real reason (validation, auth, permission…) instead of a generic message.
      console.error('Report insert failed:', insertErr);
      const detail = insertErr?.message ? ` (reason: ${insertErr.message})` : '';
      setServerError(
        insertErr?.message?.includes('Auth') || insertErr?.message?.includes('JWT')
          ? 'Your session has expired. Please sign in again and retry.'
          : `We could not save your report. Please try again in a moment.${detail}`,
      );
      setBusy(false);
      return;
    }

    // Run the agent workflow (analysis → matching → notifications). Fire and continue;
    // the dashboard shows results when the agents finish.
    void supabase.functions.invoke('agents-run', { body: { itemId: data.id } });

    showToast(isLost ? 'Lost report submitted — agents are analysing it now.' : 'Found report submitted — agents are searching for its owner.');
    navigate('/dashboard/my-reports');
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
        {isLost ? 'Report a Lost Item' : 'Report a Found Item'}
      </h1>
      <p className="mt-1 text-sm text-ink/60">
        {isLost
          ? 'The more detail you give, the better the matching engine can work for you.'
          : 'Thank you for helping. Private identifying details stay sealed until ownership is verified.'}
      </p>

      <form onSubmit={submit} className="card mt-6 space-y-5 p-6 sm:p-8" noValidate>
        <div>
          <label className="label" htmlFor="rf-name">Item name *</label>
          <input id="rf-name" className="input" value={form.itemName} onChange={set('itemName')} placeholder={isLost ? 'e.g. Blue Nike backpack' : 'e.g. Blue backpack found near lockers'} />
          <FieldError msg={errors.itemName} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="rf-cat">Category *</label>
            <select id="rf-cat" className="input" value={form.category} onChange={set('category')}>
              <option value="">Choose a category…</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <FieldError msg={errors.category} />
          </div>
          <div>
            <label className="label" htmlFor="rf-colour">Colour</label>
            <input id="rf-colour" className="input" value={form.colour} onChange={set('colour')} placeholder="e.g. Blue" />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="rf-desc">{isLost ? 'Description *' : 'Description *'}</label>
          <textarea id="rf-desc" className="input min-h-[110px]" value={form.description} onChange={set('description')} placeholder="What does it look like? What makes it recognisable? What's inside it?" />
          <FieldError msg={errors.description} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="rf-brand">{isLost ? 'Brand' : 'Brand (if known)'}</label>
            <input id="rf-brand" className="input" value={form.brand} onChange={set('brand')} placeholder="e.g. Nike — or leave blank" />
          </div>
          <div>
            <label className="label" htmlFor="rf-pub">{isLost ? 'Distinguishing features (public)' : 'Visible characteristics (public)'}</label>
            <input id="rf-pub" className="input" value={form.publicCharacteristics} onChange={set('publicCharacteristics')} placeholder="e.g. White scuff on the front zip" />
          </div>
        </div>

        {!isLost && (
          <div className="rounded-xl border border-warning/30 bg-warning-light/40 p-4">
            <label className="label" htmlFor="rf-priv">Private identifying characteristics * <span className="font-normal text-ink/50">(never shown publicly — used only for verification)</span></label>
            <textarea id="rf-priv" className="input min-h-[80px] bg-white" value={form.privateCharacteristics} onChange={set('privateCharacteristics')} placeholder="e.g. Library card inside reads 'M. Chen'; three bank cards visible" />
            <FieldError msg={errors.privateCharacteristics} />
            <div className="mt-3">
              <label className="label" htmlFor="rf-addobs">Additional observations</label>
              <textarea id="rf-addobs" className="input min-h-[70px] bg-white" value={form.additionalObservations} onChange={set('additionalObservations')} placeholder="Anything else you noticed (condition, contents, context…)" />
            </div>
          </div>
        )}

        {isLost && (
          <div>
            <label className="label" htmlFor="rf-priv2">Private identifying characteristics (only verification can see these)</label>
            <textarea id="rf-priv2" className="input min-h-[70px]" value={form.privateCharacteristics} onChange={set('privateCharacteristics')} placeholder="e.g. Physics textbook inside with name handwritten on the cover" />
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="rf-loc">{isLost ? 'Approximate last-seen location *' : 'Found location *'}</label>
            <input id="rf-loc" className="input" value={form.location} onChange={set('location')} placeholder="e.g. Central Station — Platform 2 benches" />
            <FieldError msg={errors.location} />
          </div>
          <div>
            <label className="label" htmlFor="rf-date">{isLost ? 'Date lost *' : 'Date found *'}</label>
            <input id="rf-date" type="date" className="input" value={form.date} onChange={set('date')} max={new Date().toISOString().slice(0, 10)} />
            <FieldError msg={errors.date} />
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="rf-time">{isLost ? 'Approximate time (optional)' : 'Approximate time'}</label>
            <input id="rf-time" type="time" className="input" value={form.time} onChange={set('time')} />
            <FieldError msg={errors.time} />
          </div>
          <div>
            <label className="label" htmlFor="rf-contact">Contact preference</label>
            <select id="rf-contact" className="input" value={form.contactPreference} onChange={set('contactPreference')}>
              <option value="platform">Platform messaging</option>
              <option value="email">Email</option>
              <option value="none">Do not contact me directly</option>
            </select>
          </div>
        </div>

        <div>
          <span className="label">Images</span>
          <ImageUploader urls={images} onChange={setImages} disabled={busy} />
        </div>

        {serverError && (
          <p className="rounded-xl bg-error-light px-4 py-3 text-sm font-medium text-error">{serverError}</p>
        )}

        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
          {busy ? 'Submitting…' : isLost ? 'Submit Lost Report' : 'Submit Found Report'}
        </button>
      </form>
    </div>
  );
}
