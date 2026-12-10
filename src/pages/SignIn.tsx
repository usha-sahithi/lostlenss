import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/ToastHost';
import { FieldError, Spinner } from '../components/ui';

const demoAccounts = [
  { label: 'Claimant (Maya Chen)', email: 'demo.claimant@lostlens.app' },
  { label: 'Finder (Daniel Osei)', email: 'demo.finder@lostlens.app' },
  { label: 'Admin (Avery Admin)', email: 'demo.admin@lostlens.app' },
];

export default function SignIn() {
  const { signIn } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setBusy(true);
    const { error: err } = await signIn(email.trim(), password);
    setBusy(false);
    if (err) {
      setError(err === 'Invalid login credentials' ? 'Incorrect email or password.' : err);
      return;
    }
    showToast('Signed in. Welcome back!');
    navigate('/dashboard');
  };

  return (
    <div className="bg-gradient-to-b from-ice via-sky/40 to-white">
      <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-6">
        <div className="card p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">Welcome back</h1>
          <p className="mt-1 text-sm text-ink/60">Sign in to your LOSTLENS account.</p>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div>
              <label className="label" htmlFor="signin-email">Email</label>
              <input id="signin-email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="signin-pass">Password</label>
              <input id="signin-pass" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <FieldError msg={error} />
            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy ? <Spinner className="h-4 w-4" /> : 'Sign In'}
            </button>
          </form>

          <div className="mt-4 flex justify-between text-sm">
            <Link to="/forgot-password" className="font-semibold text-primary hover:underline">Forgot password?</Link>
            <Link to="/register" className="font-semibold text-primary hover:underline">Create account</Link>
          </div>
        </div>

        <div className="card mt-5 border-primary/20 bg-ice/60 p-5">
          <h2 className="text-sm font-bold text-navy">Demo accounts</h2>
          <p className="mt-1 text-xs text-ink/60">
            Clearly-labelled demo data. Password for all three: <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-deep">lostlens-demo1</code>
          </p>
          <div className="mt-3 space-y-2">
            {demoAccounts.map((d) => (
              <button
                key={d.email}
                className="flex w-full items-center justify-between rounded-lg border border-soft/70 bg-white px-3 py-2 text-left text-xs transition hover:border-primary/40"
                onClick={() => {
                  setEmail(d.email);
                  setPassword('lostlens-demo1');
                }}
              >
                <span className="font-semibold text-navy">{d.label}</span>
                <span className="text-ink/50">{d.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
