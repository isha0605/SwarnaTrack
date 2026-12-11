'use client';
import { useEffect } from 'react';
import { X, Inbox, AlertTriangle } from 'lucide-react';
import { formatINR, formatWt, titleCase } from '@/lib/format';

export function PageHeader({ title, subtitle, icon: Icon, children }) {
  return (
    <div className="page-header d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
      <div className="d-flex align-items-center gap-3">
        {Icon && (
          <span className="page-icon">
            <Icon size={22} />
          </span>
        )}
        <div>
          <h1 className="h4 mb-0">{title}</h1>
          {subtitle && <div className="text-muted small">{subtitle}</div>}
        </div>
      </div>
      <div className="d-flex flex-wrap align-items-center gap-2">{children}</div>
    </div>
  );
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'gold', href }) {
  const body = (
    <div className={`card stat-card tone-${tone} h-100`}>
      <div className="card-body d-flex gap-3 align-items-start">
        {Icon && (
          <span className="stat-icon">
            <Icon size={20} />
          </span>
        )}
        <div className="min-w-0">
          <div className="stat-label">{label}</div>
          <div className="stat-value">{value}</div>
          {sub && <div className="stat-sub">{sub}</div>}
        </div>
      </div>
    </div>
  );
  return href ? (
    <a href={href} className="text-decoration-none">
      {body}
    </a>
  ) : (
    body
  );
}

export const Money = ({ v, className = '' }) => <span className={`num ${className}`}>{formatINR(v)}</span>;
export const Wt = ({ v, className = '' }) => <span className={`num ${className}`}>{formatWt(v)}</span>;

const BADGE = {
  in_stock: 'success',
  on_memo: 'warning',
  sold: 'secondary',
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
  active: 'primary',
  returned: 'secondary',
  converted: 'success',
  open: 'primary',
  closed: 'secondary',
  released: 'success',
  karigar: 'info',
  purchase: 'light',
  opening: 'light',
  overdue: 'danger',
};
export function StatusBadge({ status, label }) {
  const tone = BADGE[status] || 'light';
  return <span className={`badge rounded-pill text-bg-${tone} status-badge`}>{label || titleCase(status)}</span>;
}

export function Loading({ text = 'Loading…' }) {
  return (
    <div className="text-center text-muted py-5">
      <div className="spinner-border spinner-border-sm me-2" role="status" />
      {text}
    </div>
  );
}

export function ErrorAlert({ error, onClose }) {
  if (!error) return null;
  return (
    <div className="alert alert-danger d-flex align-items-start gap-2 py-2" role="alert">
      <AlertTriangle size={18} className="mt-1 flex-shrink-0" />
      <div className="flex-grow-1">{typeof error === 'string' ? error : error.message}</div>
      {onClose && <button type="button" className="btn-close" onClick={onClose} aria-label="Close" />}
    </div>
  );
}

export function Empty({ text = 'Nothing here yet', children }) {
  return (
    <div className="text-center text-muted py-5">
      <Inbox size={36} className="mb-2 opacity-50" />
      <div>{text}</div>
      {children}
    </div>
  );
}

export function Modal({ show, title, onClose, children, footer, size = '' }) {
  useEffect(() => {
    if (!show) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [show, onClose]);
  if (!show) return null;
  return (
    <>
      <div className="modal d-block" tabIndex={-1} role="dialog" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
        <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable ${size}`}>
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">{title}</h5>
              <button type="button" className="btn btn-sm btn-light ms-auto" onClick={onClose} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}

export function Field({ label, children, hint, className = 'col-md-6' }) {
  return (
    <div className={className}>
      <label className="form-label small fw-semibold text-secondary mb-1">{label}</label>
      {children}
      {hint && <div className="form-text">{hint}</div>}
    </div>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <ul className="nav nav-pills gold-pills mb-3">
      {tabs.map((t) => (
        <li className="nav-item" key={t.key}>
          <button type="button" className={`nav-link ${active === t.key ? 'active' : ''}`} onClick={() => onChange(t.key)}>
            {t.label}
            {t.count !== undefined && <span className="badge text-bg-light ms-2">{t.count}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function ProgressBar({ value, max }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="progress" style={{ height: 6 }} title={`${pct}%`}>
      <div className={`progress-bar ${pct >= 100 ? 'bg-success' : 'bg-warning'}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
