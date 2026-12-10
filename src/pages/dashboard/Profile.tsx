import { useState } from 'react';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../components/ToastHost';
import { FieldError, Spinner } from '../../components/ui';
import { UserRound, Save } from 'lucide-react';

export default function Profile() {
  const { user, profile, updateDisplayName } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (name.trim().length < 2) {
      setError('Please enter a display name (at least 2 characters).');
      return;
    }
    setBusy(true);
    const { error: err } = await updateDisplayName(name.trim());
    setBusy(false);
    if (err) setError(err);
    else showToast('Profile updated.');
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Profile</h1>
      <p className="mt-1 text-sm text-ink/60">Your account details. Your email is private and never shown publicly.</p>

      <div className="card mt-8 p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ice text-primary">
            <UserRound className="h-7 w-7" />
          </span>
          <div>
            <p className="font-bold text-navy">{profile?.display_name}</p>
            <p className="text-sm text-ink/60">{user?.email}</p>
            <p className="mt-0.5 text-xs capitalize text-ink/45">Role: {profile?.role} · Member since {profile ? new Date(profile.created_at).toLocaleDateString() : '—'}</p>
          </div>
        </div>

        <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
          <div>
            <label className="label" htmlFor="pf-name">Display name</label>
            <input id="pf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
            <FieldError msg={error} />
          </div>
          <div>
            <label className="label" htmlFor="pf-email">Email (read-only)</label>
            <input id="pf-email" className="input bg-softgrey/60" value={user?.email ?? ''} readOnly />
          </div>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} Save Changes
          </button>
        </form>
      </div>

      <div className="card mt-6 border-primary/20 bg-ice/50 p-6">
        <h2 className="font-bold text-navy">Privacy</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink/70">
          Your private item characteristics are stored separately from public data and are only used
          during ownership verification. They are never shown on the Explore page or to other users.
        </p>
      </div>
    </div>
  );
}
