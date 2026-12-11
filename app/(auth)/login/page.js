'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Coins, LogIn } from 'lucide-react';
import { api } from '@/lib/client';
import { ErrorAlert } from '@/components/ui';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/api/auth/login', { method: 'POST', body: form });
      const next = params.get('next');
      router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="d-grid gap-3">
      <ErrorAlert error={error} />
      <div>
        <label className="form-label small fw-semibold" htmlFor="email">Email</label>
        <input id="email" type="email" className="form-control" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </div>
      <div>
        <label className="form-label small fw-semibold" htmlFor="password">Password</label>
        <input id="password" type="password" className="form-control" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      </div>
      <button className="btn btn-primary" disabled={busy}>
        <LogIn size={16} /> {busy ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="auth-wrap">
      <div className="card auth-card shadow-sm">
        <div className="card-body p-4">
          <div className="d-flex align-items-center gap-2 mb-1">
            <span className="brand-mark"><Coins size={20} /></span>
            <h1 className="h4 mb-0">SwarnaTrack</h1>
          </div>
          <p className="text-muted small mb-4">CRM &amp; inventory for gold jewellery shops</p>
          <Suspense>
            <LoginForm />
          </Suspense>
          <div className="small text-muted mt-3">
            New shop? <Link href="/register">Create an account</Link>
          </div>
          <div className="small mt-3 p-2 rounded bg-light border">
            Demo login: <code>demo@swarnatrack.in</code> / <code>Demo@1234</code>
          </div>
        </div>
      </div>
    </div>
  );
}
