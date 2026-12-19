import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  ShieldCheck,
  XCircle,
  MapPin,
} from 'lucide-react';
import { CategoryIcon, getCategoryStyle } from '../components/CategoryMeta';
import { Modal } from '../components/Modal';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import type { Listing } from '../types';
import { formatPeso, formatRelativeDate } from '../utils/helpers';

const DECLINE_PRESETS = [
  'Unclear or missing item photo',
  'Price or description needs more detail',
  'Prohibited or non-campus item',
  'Duplicate listing',
];

export function AdminDashboardPage({
  onOpenListing,
}: {
  onOpenListing: (id: number) => void;
}) {
  const { db, user, approveListing, declineListing } = useStore();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'pending' | 'approved' | 'declined' | 'all'>('pending');
  const [declineTarget, setDeclineTarget] = useState<Listing | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let declined = 0;
    for (const l of db.listings) {
      const state = l.approvalStatus ?? 'approved';
      if (state === 'pending') pending += 1;
      else if (state === 'declined') declined += 1;
      else approved += 1;
    }
    return { pending, approved, declined, all: db.listings.length };
  }, [db.listings]);

  const items = useMemo(() => {
    return db.listings
      .filter((l) => {
        const state = l.approvalStatus ?? 'approved';
        if (tab === 'all') return true;
        return state === tab;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [db.listings, tab]);

  if (user?.role !== 'admin') {
    return (
      <div className="container container-narrow">
        <div className="card empty-box">
          <div className="empty-icon">
            <ShieldCheck size={24} />
          </div>
          <h3>Admin access required</h3>
          <p style={{ fontSize: 13 }}>
            Sign in with the UniSell admin account to review and approve student listings.
          </p>
        </div>
      </div>
    );
  }

  const handleApprove = (listing: Listing) => {
    const res = approveListing(listing.id);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`Approved “${listing.title}”. It is now live!`, 'success');
  };

  const handleDeclineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineTarget) return;
    const res = declineListing(declineTarget.id, declineReason);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`Declined “${declineTarget.title}”.`, 'info');
    setDeclineTarget(null);
    setDeclineReason('');
  };

  return (
    <div className="container stack-lg">
      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div>
          <span className="eyebrow">Moderation</span>
          <h1 style={{ fontSize: 26, fontWeight: 700 }}>Admin review panel</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Check student posts before they appear on the marketplace feed and seller dashboard.
          </p>
        </div>
        <span className="badge badge-verified" style={{ padding: '6px 12px', fontSize: 12 }}>
          <ShieldCheck size={14} /> {user.name}
        </span>
      </div>

      <div className="stats-grid">
        <div className="stat-box">
          <div className="stat-value" style={{ color: 'var(--warning)' }}>
            {counts.pending}
          </div>
          <div className="stat-label">Pending review</div>
        </div>
        <div className="stat-box">
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {counts.approved}
          </div>
          <div className="stat-label">Approved</div>
        </div>
        <div className="stat-box">
          <div className="stat-value" style={{ color: 'var(--danger)' }}>
            {counts.declined}
          </div>
          <div className="stat-label">Declined</div>
        </div>
      </div>

      <div className="segmented" style={{ width: 'fit-content', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`seg-btn ${tab === 'pending' ? 'active' : ''}`}
          onClick={() => setTab('pending')}
        >
          Pending ({counts.pending})
        </button>
        <button
          type="button"
          className={`seg-btn ${tab === 'approved' ? 'active' : ''}`}
          onClick={() => setTab('approved')}
        >
          Approved ({counts.approved})
        </button>
        <button
          type="button"
          className={`seg-btn ${tab === 'declined' ? 'active' : ''}`}
          onClick={() => setTab('declined')}
        >
          Declined ({counts.declined})
        </button>
        <button
          type="button"
          className={`seg-btn ${tab === 'all' ? 'active' : ''}`}
          onClick={() => setTab('all')}
        >
          All ({counts.all})
        </button>
      </div>

      {items.length === 0 ? (
        <div className="card empty-box">
          <div className="empty-icon">
            {tab === 'pending' ? <CheckCircle2 size={24} /> : <Clock size={24} />}
          </div>
          <h3>
            {tab === 'pending'
              ? 'No listings waiting for review'
              : `No ${tab} listings`}
          </h3>
          <p style={{ fontSize: 13 }}>
            {tab === 'pending'
              ? 'All student posts have been checked. New submissions will appear here automatically.'
              : 'Switch tabs to review other listings.'}
          </p>
        </div>
      ) : (
        <div className="stack-sm">
          {items.map((l) => {
            const state = l.approvalStatus ?? 'approved';
            const catStyle = getCategoryStyle(l.category);
            return (
              <div
                key={l.id}
                className="card-solid"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  borderColor: state === 'pending' ? 'var(--warning)' : undefined,
                }}
              >
                <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div
                    style={{
                      width: 84,
                      height: 84,
                      borderRadius: 14,
                      overflow: 'hidden',
                      background: catStyle.tint,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {l.image ? (
                      <img
                        src={l.image}
                        alt={l.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <span style={{ color: catStyle.color }}>
                        <CategoryIcon category={l.category} size={30} />
                      </span>
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 220 }} className="stack-sm">
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <div className="row-wrap">
                        <strong style={{ fontSize: 16 }}>{l.title}</strong>
                        <span
                          className={`badge ${
                            state === 'pending'
                              ? 'badge-warning'
                              : state === 'approved'
                                ? 'badge-success'
                                : 'badge-danger'
                          }`}
                        >
                          {state === 'pending'
                            ? 'Pending review'
                            : state === 'approved'
                              ? 'Approved'
                              : 'Declined'}
                        </span>
                      </div>
                      <strong style={{ fontSize: 17, color: 'var(--primary)' }}>
                        {formatPeso(l.price)}
                      </strong>
                    </div>

                    <div className="row-wrap" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      <span className="badge badge-category">{l.category}</span>
                      <span>{l.condition}</span>
                      <span className="row" style={{ gap: 4 }}>
                        <MapPin size={12} /> {l.meetupSpot}
                      </span>
                      <span>· {formatRelativeDate(l.createdAt)}</span>
                    </div>

                    <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{l.description}</p>

                    <div style={{ fontSize: 12, color: 'var(--label)' }}>
                      Posted by <strong>{l.sellerName}</strong> ({l.sellerCourse} ·{' '}
                      {l.sellerYearLevel})
                    </div>

                    {state === 'declined' && l.declineReason && (
                      <div
                        style={{
                          fontSize: 12,
                          color: 'var(--danger)',
                          background: 'var(--danger-soft)',
                          padding: '8px 12px',
                          borderRadius: 10,
                        }}
                      >
                        <strong>Decline reason:</strong> {l.declineReason}
                      </div>
                    )}
                  </div>
                </div>

                <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenListing(l.id)}
                  >
                    <Eye size={14} /> View details
                  </button>
                  {state !== 'declined' && (
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => {
                        setDeclineTarget(l);
                        setDeclineReason('');
                      }}
                    >
                      <XCircle size={15} /> Decline
                    </button>
                  )}
                  {state !== 'approved' && (
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => handleApprove(l)}
                    >
                      <CheckCircle2 size={15} /> Accept &amp; publish
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {declineTarget && (
        <Modal
          title="Decline listing"
          onClose={() => {
            setDeclineTarget(null);
            setDeclineReason('');
          }}
        >
          <form onSubmit={handleDeclineSubmit} className="stack">
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Let <strong>{declineTarget.sellerName}</strong> know why “
              <strong>{declineTarget.title}</strong>” was declined so they can update and resubmit.
            </p>

            <div className="row-wrap">
              {DECLINE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`chip ${declineReason === preset ? 'active' : ''}`}
                  onClick={() => setDeclineReason(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="decline-reason">
                Reason for declining
              </label>
              <textarea
                id="decline-reason"
                className="textarea"
                placeholder="Write a clear, helpful note for the student seller..."
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
              />
            </div>

            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setDeclineTarget(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-danger">
                Decline post
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
