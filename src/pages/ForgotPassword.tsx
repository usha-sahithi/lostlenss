import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { FieldError, Spinner } from '../components/ui';
import { MailCheck } from 'lucide-react';

export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    const { error: err } = await resetPassword(email.trim());
    setBusy(false);
    if (err) setError(err);
    else setSent(true);
  };

  return (
    <div className="bg-gradient-to-b from-ice via-sky/40 to-white">
      <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-6">
        <div className="card p-8">
          {sent ? (
            <div className="text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-success-light text-success">
                <MailCheck className="h-6 w-6" />
              </span>
              <h1 className="mt-4 text-xl font-extrabold text-navy">Check your inbox</h1>
              <p className="mt-2 text-sm text-ink/70">
                If an account exists for <strong>{email}</strong>, a password reset link is on its way.
              </p>
              <Link to="/signin" className="btn-primary mt-6 w-full">Back to Sign In</Link>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-extrabold tracking-tight text-navy">Reset your password</h1>
              <p className="mt-1 text-sm text-ink/60">
                Enter the email you registered with and we'll send you a reset link.
              </p>
              <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
                <div>
                  <label className="label" htmlFor="fp-email">Email</label>
                  <input id="fp-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  <FieldError msg={error} />
                </div>
                <button type="submit" className="btn-primary w-full" disabled={busy}>
                  {busy ? <Spinner className="h-4 w-4" /> : 'Send Reset Link'}
                </button>
              </form>
              <p className="mt-4 text-center text-sm text-ink/60">
                <Link to="/signin" className="font-semibold text-primary hover:underline">Back to sign in</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
