'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Coins, UserPlus } from 'lucide-react';
import { api } from '@/lib/client';
import { ErrorAlert } from '@/components/ui';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', shop_name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/api/auth/register', { method: 'POST', body: form });
      router.replace('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="card auth-card shadow-sm">
        <div className="card-body p-4">
          <div className="d-flex align-items-center gap-2 mb-1">
            <span className="brand-mark"><Coins size={20} /></span>
            <h1 className="h4 mb-0">Create your shop</h1>
          </div>
          <p className="text-muted small mb-4">Each shop sees only its own data.</p>
          <form onSubmit={submit} className="d-grid gap-3">
            <ErrorAlert error={error} />
            <input className="form-control" placeholder="Your name" required value={form.name} onChange={set('name')} />
            <input className="form-control" placeholder="Shop name" value={form.shop_name} onChange={set('shop_name')} />
            <input className="form-control" type="email" placeholder="Email" required value={form.email} onChange={set('email')} />
            <input className="form-control" type="password" placeholder="Password (min 8 characters)" minLength={8} required value={form.password} onChange={set('password')} />
            <button className="btn btn-primary" disabled={busy}>
              <UserPlus size={16} /> {busy ? 'Creating…' : 'Create account'}
            </button>
          </form>
          <div className="small text-muted mt-3">
            Already registered? <Link href="/login">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
