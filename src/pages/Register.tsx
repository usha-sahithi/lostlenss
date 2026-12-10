import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/ToastHost';
import { FieldError, Spinner } from '../components/ui';

export default function Register() {
  const { signUp } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string>();
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = 'Please enter your name (at least 2 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = 'Please enter a valid email address.';
    if (password.length < 8) errs.password = 'Password must be at least 8 characters.';
    else if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) errs.password = 'Password must include letters and numbers.';
    if (confirm !== password) errs.confirm = 'Passwords do not match.';
    setFieldErrs(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (!validate()) return;
    setBusy(true);
    const { error: err } = await signUp(email.trim(), password, name.trim());
    setBusy(false);
    if (err) {
      setError(err.includes('already registered') ? 'An account with this email already exists.' : err);
      return;
    }
    showToast('Account created. Welcome to LOSTLENS!');
    navigate('/dashboard');
  };

  return (
    <div className="bg-gradient-to-b from-ice via-sky/40 to-white">
      <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-6">
        <div className="card p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">Create your account</h1>
          <p className="mt-1 text-sm text-ink/60">Join LOSTLENS and start reuniting items with owners.</p>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div>
              <label className="label" htmlFor="reg-name">Display name</label>
              <input id="reg-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
              <FieldError msg={fieldErrs.name} />
            </div>
            <div>
              <label className="label" htmlFor="reg-email">Email</label>
              <input id="reg-email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <FieldError msg={fieldErrs.email} />
            </div>
            <div>
              <label className="label" htmlFor="reg-pass">Password</label>
              <input id="reg-pass" type="password" autoComplete="new-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <FieldError msg={fieldErrs.password} />
              <p className="mt-1 text-xs text-ink/50">At least 8 characters, with letters and numbers.</p>
            </div>
            <div>
              <label className="label" htmlFor="reg-confirm">Confirm password</label>
              <input id="reg-confirm" type="password" autoComplete="new-password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              <FieldError msg={fieldErrs.confirm} />
            </div>
            <FieldError msg={error} />
            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy ? <Spinner className="h-4 w-4" /> : 'Create Account'}
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-ink/60">
            Already have an account?{' '}
            <Link to="/signin" className="font-semibold text-primary hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
