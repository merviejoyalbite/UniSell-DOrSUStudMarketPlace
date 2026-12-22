import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  LayoutDashboard,
  ListChecks,
  LogIn,
  LogOut,
  MapPin,
  Monitor,
  Moon,
  PackagePlus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Star,
  Sun,
  Users,
  XCircle,
} from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { CategoryIcon, getCategoryStyle } from '../components/CategoryMeta';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { Modal } from '../components/Modal';
import { ListRowsSkeleton, SyncProgressBar } from '../components/Skeletons';
import { SwipeableGallery } from '../components/SwipeableGallery';
import { useStore } from '../context/StoreContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { COURSES, YEAR_LEVELS } from '../types';
import type { Listing, ListingReport, ReportStatus } from '../types';
import { formatAverageRating, formatPeso, formatRelativeDate } from '../utils/helpers';

const DECLINE_PRESETS = [
  'Unclear or missing item photo',
  'Price or description needs more detail',
  'Prohibited or non-campus item',
  'Duplicate listing',
];

function useIsDesktopWeb() {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 768,
  );

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return isDesktop;
}

export function AdminPortalApp({
  onExitToStudentApp,
}: {
  onExitToStudentApp: () => void;
}) {
  const {
    db,
    user,
    login,
    loginWithGoogle,
    logout,
    approveListing,
    declineListing,
    resolveReport,
    isCloudConnected,
    isSyncingCloud,
    refreshCloudStudents,
    seedSampleCatalog,
  } = useStore();
  const { resolved, toggle } = useTheme();
  const { showToast } = useToast();
  const isDesktop = useIsDesktopWeb();

  // Separate admin login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Console state
  const [tab, setTab] = useState<
    'pending' | 'approved' | 'declined' | 'all' | 'reports' | 'students'
  >('pending');
  const [reportFilter, setReportFilter] = useState<ReportStatus | 'all'>('pending');
  const [studentQuery, setStudentQuery] = useState('');
  const [studentCourse, setStudentCourse] = useState('All');
  const [studentYear, setStudentYear] = useState('All');
  const [inspectTarget, setInspectTarget] = useState<Listing | null>(null);
  const [declineTarget, setDeclineTarget] = useState<Listing | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [refreshingStudents, setRefreshingStudents] = useState(false);
  const [seedingCatalog, setSeedingCatalog] = useState(false);

  useEffect(() => {
    if (tab === 'students' && user?.role === 'admin' && isCloudConnected) {
      setRefreshingStudents(true);
      void refreshCloudStudents().finally(() => setRefreshingStudents(false));
    }
  }, [tab, user?.role, isCloudConnected, refreshCloudStudents]);

  const handleRefreshStudents = async () => {
    if (!isCloudConnected) {
      showToast('Sign in with Google to sync cloud student accounts.', 'info');
      return;
    }
    setRefreshingStudents(true);
    await refreshCloudStudents();
    setRefreshingStudents(false);
    showToast('Student directory refreshed.', 'success');
  };

  const handleSeedCatalog = async () => {
    setSeedingCatalog(true);
    const res = await seedSampleCatalog();
    setSeedingCatalog(false);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`Added ${res.count} sample listings to the live marketplace!`, 'success');
  };

  const reports = useMemo(() => db.reports ?? [], [db.reports]);

  const reportCounts = useMemo(() => {
    let pending = 0;
    let resolvedCount = 0;
    let dismissed = 0;
    for (const r of reports) {
      if (r.status === 'pending') pending += 1;
      else if (r.status === 'resolved') resolvedCount += 1;
      else dismissed += 1;
    }
    return { pending, resolved: resolvedCount, dismissed, all: reports.length };
  }, [reports]);

  const registeredStudents = useMemo(() => {
    return db.users
      .filter((u) => u.role !== 'admin')
      .map((student) => {
        const studentListings = db.listings.filter((l) => l.sellerId === student.id);
        const soldCount = studentListings.filter((l) => l.status === 'sold').length;
        const studentReviews = db.reviews.filter((r) => r.revieweeId === student.id);
        return {
          id: student.id,
          name: student.name,
          email: student.email,
          studentId: student.studentId ?? '—',
          course: student.course,
          yearLevel: student.yearLevel,
          photo: student.photo ?? null,
          listingsCount: studentListings.length,
          soldCount,
          reviews: studentReviews,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [db.users, db.listings, db.reviews]);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return registeredStudents.filter((s) => {
      if (studentCourse !== 'All' && s.course !== studentCourse) return false;
      if (studentYear !== 'All' && s.yearLevel !== studentYear) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.course.toLowerCase().includes(q)
      );
    });
  }, [registeredStudents, studentQuery, studentCourse, studentYear]);

  const filteredReports = useMemo(() => {
    return reports
      .filter((r) => (reportFilter === 'all' ? true : r.status === reportFilter))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [reports, reportFilter]);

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
        if (tab === 'reports' || tab === 'students') return false;
        return tab === 'all' ? true : state === tab;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [db.listings, tab]);

  // Mobile guard: Admin Portal is for desktop web only
  if (!isDesktop) {
    return (
      <div className="welcome-grid">
        <div className="welcome-backdrop" aria-hidden="true">
          <img src="/assets/aistudio/image_1e3b220f.png" alt="" referrerPolicy="no-referrer" />
        </div>
        <div className="container-auth rise-in" style={{ width: '100%' }}>
          <div className="card-solid empty-box" style={{ padding: 28 }}>
            <div className="empty-icon">
              <Monitor size={26} />
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)' }}>
              Desktop Web Only
            </h1>
            <p style={{ fontSize: 13 }}>
              The <strong>UniSell Admin Console</strong> is separated for desktop web browsers.
              This mobile view is for DOrSU students.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={onExitToStudentApp}
            >
              <Smartphone size={17} /> Open Student App
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Dedicated Admin Web Sign-In screen
  if (!user || user.role !== 'admin') {
    const handleAdminLogin = (e: React.FormEvent) => {
      e.preventDefault();
      const res = login(email, password);
      if (!res.ok) {
        setLoginError(res.error);
        return;
      }
      if (res.user.role !== 'admin') {
        logout();
        setLoginError('This portal is for authorized UniSell admins only.');
        return;
      }
      showToast('Signed in to UniSell Admin Web Console.', 'success');
    };

    return (
      <div className="welcome-grid">
        <div className="welcome-backdrop" aria-hidden="true">
          <img src="/assets/aistudio/image_1e3b220f.png" alt="" referrerPolicy="no-referrer" />
        </div>
        <div className="container-auth rise-in" style={{ width: '100%' }}>
          <div className="card-solid stack-lg" style={{ padding: 32 }}>
            <div className="row-between">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onExitToStudentApp}
              >
                <ArrowLeft size={16} /> Student app
              </button>
              <span className="badge badge-verified">
                <Monitor size={12} /> Web Console
              </span>
            </div>

            <div className="stack-sm">
              <div className="dorsu-seal-circle" style={{ width: 54, height: 54 }}>
                <img
                  src="/assets/aistudio/image_ed0a1241.png"
                  alt="Davao Oriental State University official seal"
                  referrerPolicy="no-referrer"
                />
              </div>
              <h1 style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
                UniSell Admin Portal
              </h1>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Separate web console to review, approve, or decline student marketplace posts
                before they appear on the mobile app.
              </p>
            </div>

            <form onSubmit={handleAdminLogin} className="stack">
              <div className="field">
                <label className="field-label" htmlFor="admin-email">
                  Admin email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@dorsu.edu.ph"
                  className="input"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setLoginError(null);
                  }}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="admin-password">
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="input"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setLoginError(null);
                  }}
                />
              </div>

              {loginError && <p className="field-error">{loginError}</p>}

              <button type="submit" className="btn btn-primary btn-lg btn-full">
                <LogIn size={18} /> Sign in to Admin Console
              </button>
            </form>

            <div className="row" style={{ gap: 10 }}>
              <div className="divider" style={{ flex: 1 }} />
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>or</span>
              <div className="divider" style={{ flex: 1 }} />
            </div>

            <GoogleSignInButton
              label="Sign in with Google"
              loading={googleLoading}
              onClick={async () => {
                setLoginError(null);
                setGoogleLoading(true);
                const res = await loginWithGoogle({ adminOnly: true });
                setGoogleLoading(false);
                if (!res.ok) {
                  setLoginError(res.error);
                  return;
                }
                showToast('Signed in to UniSell Admin Web Console.', 'success');
              }}
            />

            <p
              className="row"
              style={{
                fontSize: 12,
                color: 'var(--text-muted)',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <ShieldCheck size={14} color="var(--primary)" />
              Restricted to authorized UniSell moderators only.
            </p>
          </div>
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
    showToast(`Approved “${listing.title}”. Now live on Student App!`, 'success');
    if (inspectTarget?.id === listing.id) setInspectTarget(null);
  };

  const handleDeclineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineTarget) return;
    const res = declineListing(declineTarget.id, declineReason);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`Declined “${declineTarget.title}”. Seller notified.`, 'info');
    setDeclineTarget(null);
    setDeclineReason('');
    if (inspectTarget?.id === declineTarget.id) setInspectTarget(null);
  };

  const handleReportStatus = (report: ListingReport, nextStatus: 'resolved' | 'dismissed') => {
    const res = resolveReport(report.id, nextStatus);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(
      nextStatus === 'resolved'
        ? `Report for “${report.listingTitle}” marked as resolved.`
        : `Report for “${report.listingTitle}” dismissed.`,
      nextStatus === 'resolved' ? 'success' : 'info',
    );
  };

  return (
    <div className="app-shell">
      {/* Separate Web Admin Sidebar */}
      <SyncProgressBar active={isSyncingCloud} />
      <aside className="sidebar" style={{ display: 'flex' }} aria-label="Admin navigation">
        <div className="row" style={{ padding: '4px 6px' }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: 'var(--grad-primary)',
              color: 'var(--on-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ShieldCheck size={20} />
          </div>
          <div>
            <span className="brand-title" style={{ display: 'block', fontSize: 16 }}>
              UniSell Admin
            </span>
            <span className="brand-sub" style={{ display: 'block' }}>
              Web Moderation Console
            </span>
          </div>
        </div>

        <div className="divider" style={{ margin: '10px 0' }} />

        <button
          type="button"
          className={`nav-item ${tab === 'pending' ? 'active' : ''}`}
          onClick={() => setTab('pending')}
        >
          <Clock size={18} /> Pending review
          {!isSyncingCloud && counts.pending > 0 && (
            <span className="nav-badge" style={{ background: 'var(--warning)' }}>
              {counts.pending}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`nav-item ${tab === 'approved' ? 'active' : ''}`}
          onClick={() => setTab('approved')}
        >
          <CheckCircle2 size={18} /> Approved
          {!isSyncingCloud && (
            <span className="nav-badge" style={{ background: 'var(--success)' }}>
              {counts.approved}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`nav-item ${tab === 'declined' ? 'active' : ''}`}
          onClick={() => setTab('declined')}
        >
          <XCircle size={18} /> Declined
          {!isSyncingCloud && counts.declined > 0 && (
            <span className="nav-badge" style={{ background: 'var(--danger)' }}>
              {counts.declined}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`nav-item ${tab === 'all' ? 'active' : ''}`}
          onClick={() => setTab('all')}
        >
          <ListChecks size={18} /> All listings
          {!isSyncingCloud && (
            <span className="nav-badge" style={{ background: 'var(--primary)' }}>
              {counts.all}
            </span>
          )}
        </button>

        <div className="divider" style={{ margin: '8px 0' }} />

        <button
          type="button"
          className={`nav-item ${tab === 'reports' ? 'active' : ''}`}
          onClick={() => setTab('reports')}
        >
          <Flag size={18} /> Reports
          {!isSyncingCloud && reportCounts.pending > 0 && (
            <span className="nav-badge" style={{ background: 'var(--danger)' }}>
              {reportCounts.pending}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`nav-item ${tab === 'students' ? 'active' : ''}`}
          onClick={() => setTab('students')}
        >
          <Users size={18} /> Registered students
          {!isSyncingCloud && (
            <span className="nav-badge" style={{ background: 'var(--primary)' }}>
              {registeredStudents.length}
            </span>
          )}
        </button>

        <div style={{ marginTop: 'auto' }} className="stack-sm">
          <div className="divider" />
          <button type="button" className="nav-item" onClick={onExitToStudentApp}>
            <Smartphone size={18} /> Open Student App
          </button>
          <button type="button" className="nav-item" onClick={toggle}>
            {resolved === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            {resolved === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <button
            type="button"
            className="nav-item"
            style={{ color: 'var(--danger)' }}
            onClick={() => {
              logout();
              showToast('Signed out of Admin Console.');
            }}
          >
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>

      {/* Admin Main Content */}
      <main className="main-area" style={{ paddingBottom: 48 }}>
        <div className="container stack-lg">
          <div className="row-between">
            <div>
              <span className="eyebrow">
                <LayoutDashboard size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Web Admin Portal
              </span>
              <h1 style={{ fontSize: 28, fontWeight: 700 }}>
                {tab === 'pending'
                  ? 'Pending student posts'
                  : tab === 'approved'
                    ? 'Approved listings'
                    : tab === 'declined'
                      ? 'Declined listings'
                      : tab === 'reports'
                        ? 'Listing reports'
                        : tab === 'students'
                          ? 'Registered students'
                          : 'All marketplace listings'}
              </h1>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {tab === 'reports'
                  ? 'Review reports submitted by DOrSU students and take action on flagged posts.'
                  : tab === 'students'
                    ? 'Directory of verified student accounts registered on UniSell.'
                    : 'Review items posted from the UniSell student mobile app before publishing them.'}
              </p>
            </div>
            <span className="badge badge-verified" style={{ padding: '7px 14px', fontSize: 12 }}>
              <ShieldCheck size={14} /> {user.email}
            </span>
          </div>

          {!isCloudConnected && !isSyncingCloud && (
            <div
              className="card row-between"
              style={{
                padding: '12px 16px',
                background: 'var(--primary-light)',
                borderColor: 'transparent',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: 13, color: 'var(--text)' }}>
                You are viewing local data. Connect your admin Google account to sync live with the
                Android and Web student app.
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={googleLoading}
                onClick={async () => {
                  setGoogleLoading(true);
                  const res = await loginWithGoogle({ adminOnly: true });
                  setGoogleLoading(false);
                  if (!res.ok) showToast(res.error, 'error');
                  else showToast('Admin Console is now synced live!', 'success');
                }}
              >
                {googleLoading ? 'Connecting...' : 'Connect Google'}
              </button>
            </div>
          )}

          <div className="admin-stats-grid">
            <button
              type="button"
              className={`stat-box admin-stat-btn ${tab === 'pending' ? 'active' : ''}`}
              onClick={() => setTab('pending')}
            >
              <div className="stat-value tabular-nums" style={{ color: 'var(--warning)', fontSize: 24 }}>
                {isSyncingCloud ? '—' : counts.pending}
              </div>
              <div className="stat-label">Waiting approval</div>
            </button>
            <button
              type="button"
              className={`stat-box admin-stat-btn ${tab === 'approved' ? 'active' : ''}`}
              onClick={() => setTab('approved')}
            >
              <div className="stat-value tabular-nums" style={{ color: 'var(--success)', fontSize: 24 }}>
                {isSyncingCloud ? '—' : counts.approved}
              </div>
              <div className="stat-label">Live listings</div>
            </button>
            <button
              type="button"
              className={`stat-box admin-stat-btn ${tab === 'declined' ? 'active' : ''}`}
              onClick={() => setTab('declined')}
            >
              <div className="stat-value tabular-nums" style={{ color: 'var(--danger)', fontSize: 24 }}>
                {isSyncingCloud ? '—' : counts.declined}
              </div>
              <div className="stat-label">Declined</div>
            </button>
            <button
              type="button"
              className={`stat-box admin-stat-btn ${tab === 'reports' ? 'active' : ''}`}
              onClick={() => setTab('reports')}
            >
              <div className="stat-value tabular-nums" style={{ color: 'var(--danger)', fontSize: 24 }}>
                {isSyncingCloud ? '—' : reportCounts.pending}
              </div>
              <div className="stat-label">Open reports</div>
            </button>
            <button
              type="button"
              className={`stat-box admin-stat-btn ${tab === 'students' ? 'active' : ''}`}
              onClick={() => setTab('students')}
            >
              <div className="stat-value tabular-nums" style={{ color: 'var(--primary)', fontSize: 24 }}>
                {isSyncingCloud ? '—' : registeredStudents.length}
              </div>
              <div className="stat-label">Registered students</div>
            </button>
          </div>

          {tab === 'reports' ? (
            <div className="stack">
              <div className="segmented segmented-scroll" role="tablist" aria-label="Filter reports">
                {(
                  [
                    { key: 'pending', label: 'Pending', count: reportCounts.pending },
                    { key: 'resolved', label: 'Resolved', count: reportCounts.resolved },
                    { key: 'dismissed', label: 'Dismissed', count: reportCounts.dismissed },
                    { key: 'all', label: 'All', count: reportCounts.all },
                  ] as const
                ).map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    role="tab"
                    aria-selected={reportFilter === entry.key}
                    className={`seg-btn ${reportFilter === entry.key ? 'active' : ''}`}
                    onClick={() => setReportFilter(entry.key)}
                  >
                    {entry.label} ({isSyncingCloud ? '—' : entry.count})
                  </button>
                ))}
              </div>

              {isSyncingCloud ? (
                <ListRowsSkeleton count={4} />
              ) : filteredReports.length === 0 ? (
                <div className="card empty-box cloud-fade-in">
                  <div className="empty-icon">
                    <Flag size={26} />
                  </div>
                  <h3>
                    {reportFilter === 'all' ? 'No reports yet' : `No ${reportFilter} reports`}
                  </h3>
                  <p style={{ fontSize: 13 }}>
                    {reportFilter === 'pending'
                      ? 'When students flag a listing from item details, it will show up here for review.'
                      : 'Switch status tabs above to view other report records.'}
                  </p>
                </div>
              ) : (
                <div className="stack-sm cloud-fade-in">
                  {filteredReports.map((report) => {
                    const targetListing = db.listings.find((l) => l.id === report.listingId) ?? null;
                    const targetState = targetListing?.approvalStatus ?? 'approved';
                    return (
                      <div
                        key={report.id}
                        className="card-solid admin-report-card"
                        style={{
                          borderColor: report.status === 'pending' ? 'var(--warning)' : undefined,
                        }}
                      >
                        <div className="row" style={{ flex: 1, minWidth: 0, alignItems: 'flex-start' }}>
                          <div className="admin-report-thumb">
                            {report.listingImage ? (
                              <img src={report.listingImage} alt={report.listingTitle} />
                            ) : (
                              <Flag size={22} color="var(--warning)" />
                            )}
                          </div>

                          <div className="stack-sm" style={{ flex: 1, minWidth: 0, gap: 6 }}>
                            <div className="row-wrap">
                              <strong style={{ fontSize: 15 }}>{report.listingTitle}</strong>
                              <span
                                className={`badge ${
                                  report.status === 'pending'
                                    ? 'badge-warning'
                                    : report.status === 'resolved'
                                      ? 'badge-success'
                                      : 'badge-category'
                                }`}
                              >
                                {report.status === 'pending'
                                  ? 'Pending'
                                  : report.status === 'resolved'
                                    ? 'Resolved'
                                    : 'Dismissed'}
                              </span>
                              <span className="badge badge-danger">{report.reason}</span>
                            </div>

                            {report.details && (
                              <p style={{ fontSize: 13, color: 'var(--text)' }}>{report.details}</p>
                            )}

                            <div className="row-wrap" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              <span>
                                Reported by <strong>{report.reporterName}</strong> ({report.reporterEmail})
                              </span>
                              <span>· Seller: {report.sellerName}</span>
                              <span>· {formatRelativeDate(report.createdAt)}</span>
                            </div>

                            {report.resolvedAt && (
                              <div style={{ fontSize: 12, color: 'var(--label)' }}>
                                Reviewed {formatRelativeDate(report.resolvedAt)}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="row-wrap" style={{ flexShrink: 0, justifyContent: 'flex-end' }}>
                          {targetListing && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setInspectTarget(targetListing)}
                            >
                              <Eye size={14} /> Inspect
                            </button>
                          )}
                          {targetListing && targetState !== 'declined' && (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => {
                                setDeclineTarget(targetListing);
                                setDeclineReason(`Reported: ${report.reason}`);
                              }}
                            >
                              <XCircle size={14} /> Decline post
                            </button>
                          )}
                          {report.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleReportStatus(report, 'dismissed')}
                              >
                                Dismiss
                              </button>
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                onClick={() => handleReportStatus(report, 'resolved')}
                              >
                                <CheckCircle2 size={14} /> Mark resolved
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === 'students' ? (
            <div className="stack">
              <div className="admin-filter-row">
                <div className="search-pill" style={{ flex: 1, minWidth: 220 }}>
                  <Search size={17} color="var(--text-muted)" />
                  <input
                    type="search"
                    aria-label="Search registered students"
                    placeholder="Search name, email, Student ID, or course..."
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                  />
                </div>
                <select
                  className="select admin-filter-select"
                  aria-label="Filter by course"
                  value={studentCourse}
                  onChange={(e) => setStudentCourse(e.target.value)}
                >
                  <option value="All">All courses</option>
                  {COURSES.map((course) => (
                    <option key={course} value={course}>
                      {course}
                    </option>
                  ))}
                </select>
                <select
                  className="select admin-filter-select"
                  aria-label="Filter by year level"
                  value={studentYear}
                  onChange={(e) => setStudentYear(e.target.value)}
                >
                  <option value="All">All year levels</option>
                  {YEAR_LEVELS.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
                {isCloudConnected && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={refreshingStudents}
                    onClick={handleRefreshStudents}
                    style={{ minHeight: 40 }}
                  >
                    <RefreshCw size={15} />
                    {refreshingStudents ? 'Refreshing...' : 'Refresh'}
                  </button>
                )}
              </div>

              {isSyncingCloud ? (
                <ListRowsSkeleton count={4} />
              ) : filteredStudents.length === 0 ? (
                <div className="card empty-box cloud-fade-in">
                  <div className="empty-icon">
                    <Users size={26} />
                  </div>
                  <h3>No matching students</h3>
                  <p style={{ fontSize: 13 }}>
                    Try adjusting your search or course and year level filters.
                  </p>
                </div>
              ) : (
                <div className="card-solid cloud-fade-in" style={{ padding: 0, overflow: 'hidden' }}>
                  <div className="table-scroll">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Student ID</th>
                          <th>Course / Year</th>
                          <th style={{ textAlign: 'right' }}>Listings</th>
                          <th style={{ textAlign: 'right' }}>Sold</th>
                          <th style={{ textAlign: 'right' }}>Rating</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredStudents.map((student) => (
                          <tr key={student.id}>
                            <td>
                              <div className="row" style={{ gap: 10 }}>
                                <Avatar name={student.name} photo={student.photo} size={36} />
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text)' }}>
                                    {student.name}
                                  </div>
                                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                    {student.email}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="tabular-nums" style={{ fontWeight: 500 }}>
                              {student.studentId}
                            </td>
                            <td>
                              <span className="badge badge-category">{student.course}</span>{' '}
                              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {student.yearLevel}
                              </span>
                            </td>
                            <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>
                              {student.listingsCount}
                            </td>
                            <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>
                              {student.soldCount}
                            </td>
                            <td className="tabular-nums" style={{ textAlign: 'right' }}>
                              {student.reviews.length > 0 ? (
                                <span
                                  className="row"
                                  style={{
                                    justifyContent: 'flex-end',
                                    gap: 4,
                                    color: 'var(--rating)',
                                    fontWeight: 600,
                                  }}
                                >
                                  <Star size={13} fill="currentColor" />
                                  {formatAverageRating(student.reviews)}
                                  <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                                    ({student.reviews.length})
                                  </span>
                                </span>
                              ) : (
                                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No reviews</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : isSyncingCloud ? (
            <ListRowsSkeleton count={4} />
          ) : items.length === 0 ? (
            <div className="card empty-box cloud-fade-in">
              <div className="empty-icon">
                <CheckCircle2 size={26} />
              </div>
              <h3>No {tab === 'all' ? '' : tab} listings</h3>
              <p style={{ fontSize: 13 }}>
                {tab === 'pending'
                  ? 'All student posts have been reviewed. New mobile submissions will appear here.'
                  : 'Switch categories on the left sidebar to inspect other listings.'}
              </p>
              {isCloudConnected && counts.all === 0 && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={seedingCatalog}
                  onClick={handleSeedCatalog}
                >
                  <PackagePlus size={15} />
                  {seedingCatalog ? 'Loading sample catalog...' : 'Load sample catalog'}
                </button>
              )}
            </div>
          ) : (
            <div className="stack-sm cloud-fade-in">
              {items.map((l) => {
                const state = l.approvalStatus ?? 'approved';
                const catStyle = getCategoryStyle(l.category);
                return (
                  <div
                    key={l.id}
                    className="card-solid"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 18,
                      borderColor: state === 'pending' ? 'var(--warning)' : undefined,
                    }}
                  >
                    <div className="row" style={{ flex: 1, minWidth: 0, alignItems: 'flex-start' }}>
                      <div
                        style={{
                          width: 82,
                          height: 82,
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

                      <div className="stack-sm" style={{ flex: 1, minWidth: 0, gap: 4 }}>
                        <div className="row-wrap">
                          <strong style={{ fontSize: 15 }}>{l.title}</strong>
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
                        <div className="row-wrap" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          <strong style={{ color: 'var(--primary)', fontSize: 14 }}>
                            {formatPeso(l.price)}
                          </strong>
                          <span className="badge badge-category">{l.category}</span>
                          <span>{l.condition}</span>
                          <span className="row" style={{ gap: 4 }}>
                            <MapPin size={12} /> {l.meetupSpot}
                          </span>
                          <span>· {formatRelativeDate(l.createdAt)}</span>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--label)' }}>
                          Seller: <strong>{l.sellerName}</strong> ({l.sellerCourse} ·{' '}
                          {l.sellerYearLevel})
                        </div>
                        {state === 'declined' && l.declineReason && (
                          <div
                            style={{
                              fontSize: 12,
                              color: 'var(--danger)',
                              background: 'var(--danger-soft)',
                              padding: '6px 10px',
                              borderRadius: 8,
                              marginTop: 2,
                            }}
                          >
                            Reason: {l.declineReason}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="row-wrap" style={{ flexShrink: 0, justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setInspectTarget(l)}
                      >
                        <Eye size={14} /> Inspect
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
                          <CheckCircle2 size={15} /> Accept
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Inspect Listing Modal */}
      {inspectTarget && (
        <Modal title="Inspect student listing" onClose={() => setInspectTarget(null)}>
          <div className="stack">
            {(() => {
              const photos = inspectTarget.images?.length
                ? inspectTarget.images
                : inspectTarget.image
                  ? [inspectTarget.image]
                  : [];
              if (photos.length === 0) return null;
              return (
                <SwipeableGallery
                  photos={photos}
                  title={inspectTarget.title}
                  frameClassName=""
                  frameStyle={{ aspectRatio: '16 / 10', borderRadius: 14 }}
                />
              );
            })()}
            <div className="row-between">
              <strong style={{ fontSize: 18 }}>{inspectTarget.title}</strong>
              <strong style={{ fontSize: 18, color: 'var(--primary)' }}>
                {formatPeso(inspectTarget.price)}
              </strong>
            </div>
            <div className="row-wrap">
              <span className="badge badge-category">{inspectTarget.category}</span>
              <span className="badge" style={{ border: '1px solid var(--border)' }}>
                {inspectTarget.condition}
              </span>
              <span className="row" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                <MapPin size={12} /> {inspectTarget.meetupSpot}
              </span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', whiteSpace: 'pre-line' }}>
              {inspectTarget.description}
            </p>
            <div style={{ fontSize: 12, color: 'var(--label)' }}>
              Submitted by <strong>{inspectTarget.sellerName}</strong> ({inspectTarget.sellerCourse}{' '}
              · {inspectTarget.sellerYearLevel}) · {formatRelativeDate(inspectTarget.createdAt)}
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
              {(inspectTarget.approvalStatus ?? 'approved') !== 'declined' && (
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  onClick={() => {
                    setDeclineTarget(inspectTarget);
                    setDeclineReason('');
                  }}
                >
                  <XCircle size={16} /> Decline
                </button>
              )}
              {(inspectTarget.approvalStatus ?? 'approved') !== 'approved' && (
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => handleApprove(inspectTarget)}
                >
                  <CheckCircle2 size={16} /> Accept &amp; publish
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Decline Reason Modal */}
      {declineTarget && (
        <Modal
          title="Decline student post"
          onClose={() => {
            setDeclineTarget(null);
            setDeclineReason('');
          }}
        >
          <form onSubmit={handleDeclineSubmit} className="stack">
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Send a reason to <strong>{declineTarget.sellerName}</strong> so they can fix “
              <strong>{declineTarget.title}</strong>” and resubmit from the student app.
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
              <label className="field-label" htmlFor="portal-decline-reason">
                Reason for declining
              </label>
              <textarea
                id="portal-decline-reason"
                className="textarea"
                placeholder="Write feedback for the seller..."
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
              />
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setDeclineTarget(null)}>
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
