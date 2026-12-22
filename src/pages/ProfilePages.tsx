import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Heart,
  Lock,
  LogOut,
  Settings,
  Star,
  Store,
  Trash2,
  Bell,
  Moon,
  Sun,
  Monitor,
  Camera,
  ShieldCheck,
} from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { ListingCard } from '../components/ListingCard';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ListRowsSkeleton } from '../components/Skeletons';
import { useStore } from '../context/StoreContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { COURSES, YEAR_LEVELS } from '../types';
import {
  compressImageFile,
  formatAverageRating,
  formatMeetupDate,
  formatPeso,
  formatReviewCount,
  formatReviewDate,
  formatStatus,
  isStandaloneApp,
  maskStudentId,
  validateFullName,
  validateNewPassword,
} from '../utils/helpers';

export function SellerDashboardPage({
  onOpenListing,
  onEditListing,
}: {
  onOpenListing: (id: number) => void;
  onEditListing: (id: number) => void;
}) {
  const {
    db,
    user,
    updateReservationStatus,
    setListingStatus,
    deleteListing,
    deleteAllSold,
    isSyncingCloud,
  } = useStore();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'requests' | 'pending' | 'listings' | 'sold'>('requests');

  const requests = useMemo(
    () =>
      db.reservations
        .filter((r) => r.sellerId === user?.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [db.reservations, user],
  );

  const myListings = useMemo(
    () => db.listings.filter((l) => l.sellerId === user?.id),
    [db.listings, user],
  );
  const reviewListings = myListings.filter(
    (l) => (l.approvalStatus ?? 'approved') !== 'approved',
  );
  const activeListings = myListings.filter(
    (l) => (l.approvalStatus ?? 'approved') === 'approved' && l.status !== 'sold',
  );
  const soldListings = myListings.filter(
    (l) => (l.approvalStatus ?? 'approved') === 'approved' && l.status === 'sold',
  );
  const totalEarned = soldListings.reduce((sum, l) => sum + l.price, 0);

  return (
    <div className="container stack mobile-page">
      <div className="stack-sm page-header-stack">
        <div>
          <span className="eyebrow">Seller Hub</span>
          <h1 className="page-title">Seller dashboard</h1>
        </div>
        <div className="segmented segmented-scroll">
          <button
            type="button"
            className={`seg-btn ${tab === 'requests' ? 'active' : ''}`}
            onClick={() => setTab('requests')}
          >
            Requests ({requests.filter((r) => r.status === 'pending').length})
          </button>
          <button
            type="button"
            className={`seg-btn ${tab === 'pending' ? 'active' : ''}`}
            onClick={() => setTab('pending')}
          >
            Under review ({reviewListings.length})
          </button>
          <button
            type="button"
            className={`seg-btn ${tab === 'listings' ? 'active' : ''}`}
            onClick={() => setTab('listings')}
          >
            Live ({activeListings.length})
          </button>
          <button
            type="button"
            className={`seg-btn ${tab === 'sold' ? 'active' : ''}`}
            onClick={() => setTab('sold')}
          >
            Sold ({soldListings.length})
          </button>
        </div>
      </div>

      {isSyncingCloud ? (
        <ListRowsSkeleton count={3} />
      ) : null}

      {!isSyncingCloud && tab === 'requests' && (
        <div className="stack-sm cloud-fade-in">
          {requests.length === 0 ? (
            <div className="card empty-box">
              <h3>No reserve requests yet</h3>
              <p style={{ fontSize: 13 }}>Requests from verified buyers will show up here.</p>
            </div>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="card-solid row-between" style={{ flexWrap: 'wrap' }}>
                <div className="stack-sm" style={{ gap: 4 }}>
                  <div className="row-wrap">
                    <strong>{r.buyerName}</strong>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {r.buyerCourse} · {r.buyerYearLevel}
                    </span>
                    <span
                      className={`badge ${
                        r.status === 'accepted' || r.status === 'completed'
                          ? 'badge-success'
                          : r.status === 'pending'
                            ? 'badge-warning'
                            : 'badge-danger'
                      }`}
                    >
                      {formatStatus(r.status)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenListing(r.listingId)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: 'var(--primary)',
                      fontWeight: 600,
                      fontSize: 13,
                      textAlign: 'left',
                    }}
                  >
                    {r.listingTitle}
                  </button>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {r.meetupSpot} · {formatMeetupDate(r.meetupAt)}
                    {r.note ? ` · “${r.note}”` : ''}
                  </span>
                </div>
                {r.status === 'pending' && (
                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => {
                        updateReservationStatus(r.id, 'accepted');
                        showToast('Request accepted!', 'success');
                      }}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => {
                        updateReservationStatus(r.id, 'declined');
                        showToast('Request declined.');
                      }}
                    >
                      Decline
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {!isSyncingCloud && tab === 'pending' && (
        <div className="stack-sm cloud-fade-in">
          {reviewListings.length === 0 ? (
            <div className="card empty-box">
              <h3>No listings under review</h3>
              <p style={{ fontSize: 13 }}>
                New posts appear here while waiting for admin approval before going live.
              </p>
            </div>
          ) : (
            reviewListings.map((l) => {
              const isDeclined = l.approvalStatus === 'declined';
              return (
                <div
                  key={l.id}
                  className="card-solid row-between"
                  style={{
                    flexWrap: 'wrap',
                    borderColor: isDeclined ? 'var(--danger)' : 'var(--warning)',
                  }}
                >
                  <div className="row" style={{ cursor: 'pointer', flex: 1, minWidth: 200 }} onClick={() => onOpenListing(l.id)}>
                    {l.image && (
                      <img
                        src={l.image}
                        alt={l.title}
                        style={{ width: 56, height: 56, borderRadius: 12, objectFit: 'cover' }}
                      />
                    )}
                    <div className="stack-sm" style={{ gap: 4 }}>
                      <strong style={{ fontSize: 14 }}>{l.title}</strong>
                      <div className="row-wrap">
                        <span style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 700 }}>
                          {formatPeso(l.price)}
                        </span>
                        <span className={`badge ${isDeclined ? 'badge-danger' : 'badge-warning'}`}>
                          {isDeclined ? 'Declined' : 'Pending approval'}
                        </span>
                      </div>
                      {isDeclined && l.declineReason && (
                        <span style={{ fontSize: 12, color: 'var(--danger)' }}>
                          Reason: {l.declineReason}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="row-wrap">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onEditListing(l.id)}
                    >
                      <Edit3 size={14} /> {isDeclined ? 'Edit & resubmit' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => {
                        deleteListing(l.id);
                        showToast('Listing deleted.');
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {!isSyncingCloud && tab === 'listings' && (
        <div className="stack-sm cloud-fade-in">
          {activeListings.length === 0 ? (
            <div className="card empty-box">
              <h3>No live listings</h3>
            </div>
          ) : (
            activeListings.map((l) => (
              <div key={l.id} className="card-solid row-between" style={{ flexWrap: 'wrap' }}>
                <div className="row" style={{ cursor: 'pointer' }} onClick={() => onOpenListing(l.id)}>
                  {l.image && (
                    <img
                      src={l.image}
                      alt={l.title}
                      style={{ width: 56, height: 56, borderRadius: 12, objectFit: 'cover' }}
                    />
                  )}
                  <div>
                    <strong style={{ display: 'block', fontSize: 14 }}>{l.title}</strong>
                    <span style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 700 }}>
                      {formatPeso(l.price)}
                    </span>{' '}
                    <span className={`badge badge-${l.status}`}>{formatStatus(l.status)}</span>
                  </div>
                </div>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    onClick={() => {
                      setListingStatus(l.id, 'sold');
                      showToast('Marked as sold!', 'success');
                    }}
                  >
                    Mark sold
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onEditListing(l.id)}
                  >
                    <Edit3 size={14} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    onClick={() => {
                      deleteListing(l.id);
                      showToast('Listing deleted.');
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {!isSyncingCloud && tab === 'sold' && (
        <div className="stack cloud-fade-in">
          <div className="card-solid row-between">
            <div>
              <span className="eyebrow">Total Earned</span>
              <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--primary)' }}>
                {formatPeso(totalEarned)}
              </div>
            </div>
            {soldListings.length > 0 && (
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={() => {
                  const count = deleteAllSold();
                  showToast(`Deleted ${count} sold ${count === 1 ? 'listing' : 'listings'}.`);
                }}
              >
                <Trash2 size={14} /> Delete all sold
              </button>
            )}
          </div>
          {soldListings.length === 0 ? (
            <div className="card empty-box">
              <h3>No sold items yet</h3>
            </div>
          ) : (
            <div className="stack-sm">
              {soldListings.map((l) => (
                <div key={l.id} className="card-solid row-between">
                  <div className="row" style={{ cursor: 'pointer' }} onClick={() => onOpenListing(l.id)}>
                    {l.image && (
                      <img
                        src={l.image}
                        alt={l.title}
                        style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover' }}
                      />
                    )}
                    <div>
                      <strong style={{ display: 'block', fontSize: 14 }}>{l.title}</strong>
                      <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                        {formatPeso(l.price)} · Sold
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    onClick={() => {
                      deleteListing(l.id);
                      showToast('Sold listing deleted.');
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ProfilePage({
  onOpenListing,
  onNavigate,
}: {
  onOpenListing: (id: number) => void;
  onNavigate: (
    route: 'edit-profile' | 'dashboard' | 'admin' | 'favorites' | 'notifications' | 'settings',
  ) => void;
}) {
  const { db, user, favorites, pendingApprovalCount, toggleFavorite, logout } = useStore();
  const [tab, setTab] = useState<'profile' | 'shop'>('profile');

  if (!user) return null;

  const myListings = db.listings.filter((l) => l.sellerId === user.id);
  const activeListings = myListings.filter(
    (l) => (l.approvalStatus ?? 'approved') === 'approved' && l.status !== 'sold',
  );
  const soldCount = myListings.filter(
    (l) => (l.approvalStatus ?? 'approved') === 'approved' && l.status === 'sold',
  ).length;
  const receivedReviews = db.reviews.filter((r) => r.revieweeId === user.id);
  const submittedReviews = db.reviews.filter((r) => r.reviewerId === user.id);

  return (
    <div className="container stack mobile-page">
      <div className="profile-header-row">
        <div>
          <span className="eyebrow">Account</span>
          <h1 className="page-title">Profile</h1>
        </div>
        <div className="segmented profile-segmented">
          <button
            type="button"
            className={`seg-btn ${tab === 'profile' ? 'active' : ''}`}
            onClick={() => setTab('profile')}
          >
            Profile
          </button>
          <button
            type="button"
            className={`seg-btn ${tab === 'shop' ? 'active' : ''}`}
            onClick={() => setTab('shop')}
          >
            Seller shop
          </button>
        </div>
      </div>

      <div className="profile-grid">
        <div className="card-solid stack">
          <div className="row">
            <Avatar name={user.name} photo={user.photo} size={64} />
            <div style={{ minWidth: 0 }}>
              <div className="row" style={{ gap: 6 }}>
                <strong style={{ fontSize: 18 }}>{user.name}</strong>
                <CheckCircle2 size={16} color="var(--verified)" />
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {user.course} · {user.yearLevel}
              </p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{user.email}</p>
            </div>
          </div>

          {user.studentId && (
            <div className="row" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              <Lock size={13} /> Student ID: {maskStudentId(user.studentId)}
            </div>
          )}

          <div className="stats-grid">
            <div className="stat-box">
              <div className="stat-value">{receivedReviews.length}</div>
              <div className="stat-label">Reviews</div>
            </div>
            <div className="stat-box">
              <div className="stat-value">{soldCount}</div>
              <div className="stat-label">Sold</div>
            </div>
            <div className="stat-box">
              <div className="stat-value">{myListings.length}</div>
              <div className="stat-label">Listings</div>
            </div>
          </div>

          <button type="button" className="btn btn-secondary btn-full" onClick={() => onNavigate('edit-profile')}>
            <Edit3 size={15} /> Edit profile
          </button>
        </div>

        {tab === 'profile' ? (
          <div className="stack">
            <div className="card-solid stack-sm">
              <button type="button" className="nav-item" onClick={() => onNavigate('dashboard')}>
                <Store size={18} /> Seller dashboard
              </button>
              {user.role === 'admin' && !isStandaloneApp() && (
                <button type="button" className="nav-item" onClick={() => onNavigate('admin')}>
                  <ShieldCheck size={18} /> Admin review panel
                  {pendingApprovalCount > 0 && (
                    <span className="nav-badge" style={{ background: 'var(--warning)' }}>
                      {pendingApprovalCount}
                    </span>
                  )}
                </button>
              )}
              <button type="button" className="nav-item" onClick={() => onNavigate('favorites')}>
                <Heart size={18} /> Saved items ({favorites.length})
              </button>
              <button type="button" className="nav-item" onClick={() => onNavigate('notifications')}>
                <Bell size={18} /> Notifications
              </button>
              <button type="button" className="nav-item" onClick={() => onNavigate('settings')}>
                <Settings size={18} /> Settings &amp; theme
              </button>
              <div className="divider" />
              <button
                type="button"
                className="nav-item"
                style={{ color: 'var(--danger)' }}
                onClick={logout}
              >
                <LogOut size={18} /> Log out
              </button>
            </div>

            {submittedReviews.length > 0 && (
              <div className="card-solid stack-sm">
                <h3 style={{ fontSize: 15, fontWeight: 700 }}>Reviews you submitted</h3>
                {submittedReviews.map((r) => (
                  <div key={r.id} style={{ fontSize: 13 }}>
                    <div className="row-between">
                      <strong>{r.revieweeName}</strong>
                      <span style={{ color: 'var(--rating)' }}>{'★'.repeat(r.rating)}</span>
                    </div>
                    <p style={{ color: 'var(--text-muted)' }}>{r.comment || 'No comment'}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="stack">
            <div className="card-solid row-between">
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700 }}>Shop rating</h3>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {formatReviewCount(receivedReviews.length)}
                </p>
              </div>
              <div className="row" style={{ color: 'var(--rating)', fontSize: 22, fontWeight: 700 }}>
                <Star size={20} fill="currentColor" />
                {formatAverageRating(receivedReviews)}
              </div>
            </div>

            <div className="stack-sm">
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Active listings ({activeListings.length})</h3>
              {activeListings.length === 0 ? (
                <div className="card empty-box">
                  <p style={{ fontSize: 13 }}>No active items in your shop.</p>
                </div>
              ) : (
                <div className="listings-grid">
                  {activeListings.map((item) => (
                    <ListingCard
                      key={item.id}
                      listing={item}
                      saved={favorites.includes(item.id)}
                      onToggleSave={() => toggleFavorite(item.id)}
                      onOpen={() => onOpenListing(item.id)}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="card-solid stack-sm">
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Recent reviews</h3>
              {receivedReviews.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No reviews yet.</p>
              ) : (
                receivedReviews.map((r) => (
                  <div key={r.id} className="stack-sm" style={{ gap: 4 }}>
                    <div className="row-between">
                      <strong>{r.reviewerName}</strong>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {formatReviewDate(r.createdAt)}
                      </span>
                    </div>
                    <div style={{ color: 'var(--rating)', fontSize: 13 }}>{'★'.repeat(r.rating)}</div>
                    {r.comment && <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{r.comment}</p>}
                    <div className="row-wrap">
                      {r.tags.map((t) => (
                        <span key={t} className="badge badge-category">
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="divider" />
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function EditProfilePage({ onBack }: { onBack: () => void }) {
  const { user, updateProfile, changePassword } = useStore();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name ?? '');
  const [course, setCourse] = useState(user?.course ?? COURSES[0]);
  const [yearLevel, setYearLevel] = useState(user?.yearLevel ?? YEAR_LEVELS[0]);
  const [photo, setPhoto] = useState<string | null>(user?.photo ?? null);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 400, 0.72);
    setPhoto(compressed);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const nameErr = validateFullName(name);
    if (nameErr) return setError(nameErr);

    const res = updateProfile({ name, course, yearLevel, photo });
    if (!res.ok) return setError(res.error);

    if (curPw || newPw) {
      const pwErr = validateNewPassword(newPw, curPw);
      if (pwErr) return setError(pwErr);
      const pwRes = changePassword(curPw, newPw);
      if (!pwRes.ok) return setError(pwRes.error);
      setCurPw('');
      setNewPw('');
    }
    showToast('Profile updated!', 'success');
    onBack();
  };

  return (
    <div className="container container-narrow stack-lg">
      <div className="row">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
          <ArrowLeft size={18} />
        </button>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Edit profile</h1>
      </div>

      <form onSubmit={handleSave} className="card-solid stack-lg">
        <div className="row">
          <Avatar name={name || user.name} photo={photo} size={72} />
          <div className="row-wrap">
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              <Camera size={15} /> Change photo
              <input type="file" accept="image/*" hidden onChange={handlePhoto} />
            </label>
            {photo && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPhoto(null)}>
                Remove photo
              </button>
            )}
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="ep-name">
            Full name
          </label>
          <input id="ep-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="ep-course">
              Course
            </label>
            <select id="ep-course" className="select" value={course} onChange={(e) => setCourse(e.target.value)}>
              {COURSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ep-year">
              Year level
            </label>
            <select id="ep-year" className="select" value={yearLevel} onChange={(e) => setYearLevel(e.target.value)}>
              {YEAR_LEVELS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <span className="field-label">School email (verified)</span>
          <input className="input" value={user.email} disabled />
          <span className="field-hint">Contact your school office to change this.</span>
        </div>

        <div className="divider" />

        <div className="stack-sm">
          <span className="eyebrow">Optional password change</span>
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="ep-curpw">
                Current password
              </label>
              <input
                id="ep-curpw"
                type="password"
                className="input"
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ep-newpw">
                New password
              </label>
              <input
                id="ep-newpw"
                type="password"
                className="input"
                placeholder="Min 8 characters"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
              />
            </div>
          </div>
        </div>

        {error && <p className="field-error">{error}</p>}

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Save changes
          </button>
        </div>
      </form>
    </div>
  );
}

export function SettingsPage({ onBack }: { onBack: () => void }) {
  const { mode, setMode } = useTheme();

  return (
    <div className="container container-narrow stack-lg">
      <div className="row">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
          <ArrowLeft size={18} />
        </button>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Settings</h1>
      </div>

      <div className="card-solid stack">
        <div>
          <h3 style={{ fontSize: 16, fontWeight: 700 }}>Appearance</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Choose how UniSell looks on this device.
          </p>
        </div>
        <div className="row-wrap">
          <button
            type="button"
            className={`chip ${mode === 'light' ? 'active' : ''}`}
            onClick={() => setMode('light')}
          >
            <Sun size={15} /> Light
          </button>
          <button
            type="button"
            className={`chip ${mode === 'dark' ? 'active' : ''}`}
            onClick={() => setMode('dark')}
          >
            <Moon size={15} /> Dark
          </button>
          <button
            type="button"
            className={`chip ${mode === 'system' ? 'active' : ''}`}
            onClick={() => setMode('system')}
          >
            <Monitor size={15} /> System
          </button>
        </div>
      </div>

      <PWAInstallButton variant="card" alwaysShowGuide />

      <div className="card-solid stack-sm">
        <div className="row" style={{ gap: 8 }}>
          <ShieldCheck size={18} color="var(--primary)" />
          <h3 style={{ fontSize: 16, fontWeight: 700 }}>About UniSell</h3>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.55 }}>
          Official student-to-student marketplace for Davao Oriental State University (DOrSU).
          Access is restricted to verified <strong>@dorsu.edu.ph</strong> accounts, and listings
          are reviewed before going live to keep campus meet-ups safe.
        </p>
        <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>
          Version 1.0 · Mati City, Davao Oriental
        </span>
      </div>
    </div>
  );
}
