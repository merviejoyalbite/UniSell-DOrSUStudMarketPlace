import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Edit3,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Star,
  Trash2,
  Camera,
  Clock,
  XCircle,
} from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { CategoryIcon, getCategoryStyle } from '../components/CategoryMeta';
import { Modal } from '../components/Modal';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { MEETUP_SPOTS, REPORT_REASONS, REVIEW_TAGS } from '../types';
import type { ReportReason, ReviewTag } from '../types';
import {
  formatAverageRating,
  formatMeetupDate,
  formatPeso,
  formatRelativeDate,
  formatStatus,
} from '../utils/helpers';

export function ListingDetailsPage({
  listingId,
  onBack,
  onEdit,
  onOpenChat,
}: {
  listingId: number;
  onBack: () => void;
  onEdit: (id: number) => void;
  onOpenChat: (chatId: number) => void;
}) {
  const {
    db,
    user,
    favorites,
    toggleFavorite,
    setListingStatus,
    approveListing,
    declineListing,
    deleteListing,
    createReservation,
    updateReservationStatus,
    getOrCreateChat,
    submitReview,
    createReport,
  } = useStore();
  const { showToast } = useToast();

  const listing = db.listings.find((l) => l.id === listingId);
  const [activePhoto, setActivePhoto] = useState(0);
  const [showReserveModal, setShowReserveModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showDeclineModal, setShowDeclineModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [reportReason, setReportReason] = useState<ReportReason>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');

  // Reserve form state
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const [meetupDate, setMeetupDate] = useState(tomorrow);
  const [meetupTime, setMeetupTime] = useState('14:00');
  const [meetupSpot, setMeetupSpot] = useState<string>(listing?.meetupSpot ?? MEETUP_SPOTS[0]);
  const [reserveNote, setReserveNote] = useState('');

  // Review form state
  const [rating, setRating] = useState(5);
  const [tags, setTags] = useState<ReviewTag[]>(['Friendly']);
  const [comment, setComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  const sellerReviews = useMemo(
    () => (listing ? db.reviews.filter((r) => r.revieweeId === listing.sellerId) : []),
    [db.reviews, listing],
  );

  const myReservation = useMemo(() => {
    if (!listing || !user) return null;
    return (
      db.reservations
        .filter((r) => r.listingId === listing.id && r.buyerId === user.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] ??
      null
    );
  }, [db.reservations, listing, user]);

  const alreadyReviewed = useMemo(() => {
    if (!myReservation || !user) return false;
    return db.reviews.some(
      (r) => r.reservationId === myReservation.id && r.reviewerId === user.id,
    );
  }, [db.reviews, myReservation, user]);

  const hasOpenReport = useMemo(() => {
    if (!listing || !user) return false;
    return (db.reports ?? []).some(
      (r) =>
        r.listingId === listing.id &&
        r.reporterId === user.id &&
        r.status === 'pending',
    );
  }, [db.reports, listing, user]);

  if (!listing) {
    return (
      <div className="container stack">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack} style={{ width: 'fit-content' }}>
          <ArrowLeft size={16} /> Back
        </button>
        <div className="card empty-box">
          <h3>Listing not found</h3>
          <p style={{ fontSize: 13 }}>It may have been deleted by the seller.</p>
        </div>
      </div>
    );
  }

  const isOwner = user?.id === listing.sellerId;
  const isAdmin = user?.role === 'admin';
  const approvalState = listing.approvalStatus ?? 'approved';
  const isSaved = favorites.includes(listing.id);

  if (approvalState !== 'approved' && !isOwner && !isAdmin) {
    return (
      <div className="container stack">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack} style={{ width: 'fit-content' }}>
          <ArrowLeft size={16} /> Back
        </button>
        <div className="card empty-box">
          <div className="empty-icon">
            <Clock size={24} />
          </div>
          <h3>Pending admin approval</h3>
          <p style={{ fontSize: 13 }}>
            This listing is currently under review by the UniSell admin and is not public yet.
          </p>
        </div>
      </div>
    );
  }
  const catStyle = getCategoryStyle(listing.category);
  const photos = listing.images?.length
    ? listing.images
    : listing.image
      ? [listing.image]
      : [];
  const currentImg = photos[activePhoto] ?? photos[0] ?? null;
  const currentSrc = listing.imageSources?.[activePhoto];
  const sellerUser = db.users.find((u) => u.id === listing.sellerId);

  const handleMessage = () => {
    const res = getOrCreateChat(listing.id);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    onOpenChat(res.chat.id);
  };

  const handleReserveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const iso = new Date(`${meetupDate}T${meetupTime}:00`).toISOString();
    const res = createReservation({
      listingId: listing.id,
      meetupSpot,
      meetupAt: iso,
      note: reserveNote,
    });
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast('Reserve request sent to seller!', 'success');
    setShowReserveModal(false);
    setReserveNote('');
  };

  const handleStatusChange = (status: 'available' | 'reserved' | 'sold') => {
    const res = setListingStatus(listing.id, status);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`Listing marked as ${status}.`, 'success');
  };

  const handleDelete = () => {
    const res = deleteListing(listing.id);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast('Listing deleted.', 'success');
    onBack();
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!myReservation) return;
    const res = submitReview({
      listingId: listing.id,
      reservationId: myReservation.id,
      rating,
      tags,
      comment,
    });
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    setReviewSubmitted(true);
    showToast('Thank you for your review!', 'success');
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createReport({
      listingId: listing.id,
      reason: reportReason,
      details: reportDetails,
    });
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    showToast('Report submitted. Admins will review this listing.', 'success');
    setShowReportModal(false);
    setReportReason(REPORT_REASONS[0]);
    setReportDetails('');
  };

  return (
    <div className="container stack detail-page">
      <div className="row-between detail-topbar-desktop">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Back
        </button>
        {!isOwner && (
          <button
            type="button"
            className="icon-btn"
            onClick={() => toggleFavorite(listing.id)}
            aria-label={isSaved ? 'Unsave listing' : 'Save listing'}
            style={{ color: isSaved ? 'var(--favorite)' : undefined }}
          >
            <Heart size={18} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      <div className="two-col">
        {/* Left: Gallery */}
        <div className="stack-sm detail-gallery-col">
          <div
            className="card detail-gallery-frame"
            style={{
              padding: 0,
              overflow: 'hidden',
              position: 'relative',
              background: catStyle.tint,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div className="detail-overlay-actions">
              <button
                type="button"
                className="detail-float-btn"
                onClick={onBack}
                aria-label="Back"
              >
                <ArrowLeft size={20} />
              </button>
              {!isOwner && (
                <button
                  type="button"
                  className="detail-float-btn"
                  onClick={() => toggleFavorite(listing.id)}
                  aria-label={isSaved ? 'Unsave listing' : 'Save listing'}
                  style={{ color: isSaved ? 'var(--favorite)' : undefined }}
                >
                  <Heart size={20} fill={isSaved ? 'currentColor' : 'none'} />
                </button>
              )}
            </div>
            {currentImg ? (
              <img
                src={currentImg}
                alt={listing.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <span style={{ color: catStyle.color }}>
                <CategoryIcon category={listing.category} size={64} />
              </span>
            )}
            {currentSrc && listing.imageType !== 'sample' && (
              <span className="sample-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Camera size={11} /> {currentSrc === 'camera' ? 'Taken with camera' : 'From gallery'}
              </span>
            )}
            {photos.length > 1 && (
              <span
                className="sample-badge"
                style={{ left: 'auto', right: 12, bottom: 12 }}
              >
                {activePhoto + 1} / {photos.length}
              </span>
            )}
            {listing.status === 'sold' && (
              <div className="sold-ribbon">
                <span>SOLD</span>
              </div>
            )}
          </div>

          {photos.length > 1 && (
            <div className="row" style={{ overflowX: 'auto', paddingBottom: 4 }}>
              {photos.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActivePhoto(idx)}
                  style={{
                    width: 64,
                    height: 64,
                    flexShrink: 0,
                    borderRadius: 12,
                    overflow: 'hidden',
                    padding: 0,
                    border: idx === activePhoto ? '2px solid var(--primary)' : '1px solid var(--border)',
                    background: 'none',
                  }}
                >
                  <img src={p} alt={`Photo ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Info & Actions */}
        <div className="stack">
          <div className="row-wrap">
            <span className="badge badge-category">
              <CategoryIcon category={listing.category} size={12} /> {listing.category}
            </span>
            <span className="badge" style={{ background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
              {listing.condition}
            </span>
            <span
              className={`badge ${
                listing.status === 'available'
                  ? 'badge-available'
                  : listing.status === 'reserved'
                    ? 'badge-reserved'
                    : 'badge-sold'
              }`}
            >
              {formatStatus(listing.status)}
            </span>
          </div>

          <div>
            <div style={{ fontSize: 30, fontWeight: 700, color: 'var(--primary)' }}>
              {formatPeso(listing.price)}
            </div>
            <h1 style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.25 }}>{listing.title}</h1>
            <p className="row" style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>
              <MapPin size={14} /> {listing.meetupSpot} · {formatRelativeDate(listing.createdAt)}
            </p>
          </div>

          {/* Seller card */}
          <div className="card-solid row-between">
            <div className="row">
              <Avatar name={listing.sellerName} photo={sellerUser?.photo} size={46} />
              <div>
                <div className="row" style={{ gap: 6 }}>
                  <strong>{listing.sellerName}</strong>
                  <CheckCircle2 size={15} color="var(--verified)" />
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {listing.sellerCourse} · {listing.sellerYearLevel}
                </div>
                <div className="row" style={{ fontSize: 12, gap: 4, color: 'var(--rating)', marginTop: 2 }}>
                  <Star size={12} fill="currentColor" />
                  <strong>{formatAverageRating(sellerReviews)}</strong>
                  <span style={{ color: 'var(--text-muted)' }}>
                    ({sellerReviews.length})
                  </span>
                </div>
              </div>
            </div>
            <span className="badge badge-verified">Verified DOrSU</span>
          </div>

          <div className="card stack-sm">
            <h3 style={{ fontSize: 15, fontWeight: 700 }}>Description</h3>
            <p style={{ fontSize: 14, color: 'var(--text-muted)', whiteSpace: 'pre-line' }}>
              {listing.description}
            </p>
          </div>

          <div
            className="card row"
            style={{
              background: 'var(--primary-light)',
              borderColor: 'var(--border)',
              alignItems: 'flex-start',
            }}
          >
            <ShieldCheck size={20} color="var(--primary)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 13 }}>
              <strong style={{ color: 'var(--primary)', display: 'block' }}>Safe campus meet-up</strong>
              <span style={{ color: 'var(--text-muted)' }}>
                Meet at {listing.meetupSpot} during campus hours. Inspect the item before paying in cash.
              </span>
            </div>
          </div>

          {!isOwner && !isAdmin && approvalState === 'approved' && (
            <div className="row" style={{ justifyContent: 'flex-start' }}>
              {hasOpenReport ? (
                <span className="badge badge-warning">
                  <Flag size={12} /> Report submitted · Pending admin review
                </span>
              ) : (
                <button
                  type="button"
                  className="report-link-btn"
                  onClick={() => {
                    setReportReason(REPORT_REASONS[0]);
                    setReportDetails('');
                    setShowReportModal(true);
                  }}
                >
                  <Flag size={14} /> Report this listing
                </button>
              )}
            </div>
          )}

          {/* Existing buyer reservation status */}
          {!isOwner && myReservation && (
            <div className="card-solid stack-sm">
              <div className="row-between">
                <strong style={{ fontSize: 14 }}>Your reserve request</strong>
                <span
                  className={`badge ${
                    myReservation.status === 'accepted' || myReservation.status === 'completed'
                      ? 'badge-success'
                      : myReservation.status === 'pending'
                        ? 'badge-warning'
                        : 'badge-danger'
                  }`}
                >
                  {formatStatus(myReservation.status)}
                </span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {myReservation.meetupSpot} · {formatMeetupDate(myReservation.meetupAt)}
              </p>
              {(myReservation.status === 'pending' || myReservation.status === 'accepted') &&
                listing.status !== 'sold' && (
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    style={{ width: 'fit-content' }}
                    onClick={() => {
                      updateReservationStatus(myReservation.id, 'cancelled');
                      showToast('Reserve request cancelled.');
                    }}
                  >
                    Cancel request
                  </button>
                )}
              {listing.status === 'sold' &&
                (myReservation.status === 'accepted' || myReservation.status === 'completed') &&
                (alreadyReviewed ? (
                  <span style={{ fontSize: 12, color: 'var(--success)', fontWeight: 600 }}>
                    You already reviewed this completed sale.
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={() => {
                      setReviewSubmitted(false);
                      setShowReviewModal(true);
                    }}
                  >
                    <Star size={15} /> Rate &amp; review seller
                  </button>
                ))}
            </div>
          )}

          {/* Moderation banner for owner & admin */}
          {approvalState !== 'approved' && (isOwner || isAdmin) && (
            <div
              className="card stack-sm"
              style={{
                borderColor: approvalState === 'pending' ? 'var(--warning)' : 'var(--danger)',
                background:
                  approvalState === 'pending' ? 'var(--warning-soft)' : 'var(--danger-soft)',
              }}
            >
              <div className="row" style={{ gap: 8 }}>
                {approvalState === 'pending' ? (
                  <Clock size={18} color="var(--warning)" />
                ) : (
                  <XCircle size={18} color="var(--danger)" />
                )}
                <strong
                  style={{
                    fontSize: 14,
                    color: approvalState === 'pending' ? 'var(--warning)' : 'var(--danger)',
                  }}
                >
                  {approvalState === 'pending'
                    ? 'Waiting for admin approval'
                    : 'Declined by admin'}
                </strong>
              </div>
              <p style={{ fontSize: 13, color: 'var(--text)' }}>
                {approvalState === 'pending'
                  ? 'This listing is hidden from buyers and the marketplace feed until an admin approves it.'
                  : listing.declineReason
                    ? `Reason: ${listing.declineReason}. Update the post and save to resubmit for review.`
                    : 'Update the post and save to resubmit it for admin review.'}
              </p>
            </div>
          )}

          {/* Admin moderation actions */}
          {isAdmin && (
            <div className="card-solid stack-sm">
              <span className="eyebrow">Admin review</span>
              <div className="form-grid-2">
                {approvalState !== 'approved' && (
                  <button
                    type="button"
                    className="btn btn-success btn-full"
                    onClick={() => {
                      const res = approveListing(listing.id);
                      if (!res.ok) showToast(res.error, 'error');
                      else showToast('Listing approved and published!', 'success');
                    }}
                  >
                    <CheckCircle2 size={16} /> Accept &amp; publish
                  </button>
                )}
                {approvalState !== 'declined' && (
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-full"
                    onClick={() => {
                      setDeclineReason('');
                      setShowDeclineModal(true);
                    }}
                  >
                    <XCircle size={16} /> Decline post
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Action buttons */}
          {isOwner ? (
            <div className="card-solid stack-sm">
              <span className="eyebrow">Owner controls</span>
              <div className="form-grid-2">
                {listing.status !== 'sold' && approvalState === 'approved' && (
                  <button
                    type="button"
                    className="btn btn-success btn-full"
                    onClick={() => handleStatusChange('sold')}
                  >
                    <CheckCircle2 size={16} /> Mark as sold
                  </button>
                )}
                {listing.status === 'available' && approvalState === 'approved' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-full"
                    onClick={() => handleStatusChange('reserved')}
                  >
                    Mark as reserved
                  </button>
                )}
                {listing.status === 'reserved' && approvalState === 'approved' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-full"
                    onClick={() => handleStatusChange('available')}
                  >
                    Mark as available
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-full"
                  onClick={() => onEdit(listing.id)}
                >
                  <Edit3 size={16} /> {approvalState === 'declined' ? 'Edit & resubmit' : 'Edit listing'}
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline btn-full"
                  onClick={() => setShowDeleteModal(true)}
                >
                  <Trash2 size={16} /> Delete listing
                </button>
              </div>
            </div>
          ) : approvalState === 'approved' ? (
            <div className="detail-action-bar">
              <button type="button" className="btn btn-primary detail-action-msg" onClick={handleMessage}>
                <MessageCircle size={18} /> Message
              </button>
              {listing.status !== 'sold' && !myReservation ? (
                <button
                  type="button"
                  className="btn btn-accent detail-action-reserve"
                  onClick={() => {
                    setMeetupSpot(listing.meetupSpot);
                    setShowReserveModal(true);
                  }}
                >
                  <CalendarCheck size={18} /> Reserve item
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary detail-action-reserve"
                  onClick={() => toggleFavorite(listing.id)}
                >
                  <Heart size={18} fill={isSaved ? 'var(--favorite)' : 'none'} color={isSaved ? 'var(--favorite)' : undefined} />
                  {isSaved ? 'Saved' : 'Save'}
                </button>
              )}
            </div>
          ) : null}

      {/* Decline Modal */}
      {showDeclineModal && (
        <Modal title="Decline listing" onClose={() => setShowDeclineModal(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = declineListing(listing.id, declineReason);
              if (!res.ok) showToast(res.error, 'error');
              else {
                showToast('Listing declined and seller notified.', 'info');
                setShowDeclineModal(false);
              }
            }}
            className="stack"
          >
            <div className="field">
              <label className="field-label" htmlFor="details-decline-reason">
                Reason for declining
              </label>
              <textarea
                id="details-decline-reason"
                className="textarea"
                placeholder="Explain what the seller should fix before resubmitting..."
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
              />
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowDeclineModal(false)}>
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
      </div>

      {/* Reserve Modal */}
      {showReserveModal && (
        <Modal title="Request a campus meet-up" onClose={() => setShowReserveModal(false)}>
          <form onSubmit={handleReserveSubmit} className="stack">
            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="res-date">
                  Date
                </label>
                <input
                  id="res-date"
                  type="date"
                  className="input"
                  required
                  value={meetupDate}
                  onChange={(e) => setMeetupDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="res-time">
                  Time
                </label>
                <input
                  id="res-time"
                  type="time"
                  className="input"
                  required
                  value={meetupTime}
                  onChange={(e) => setMeetupTime(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="res-spot">
                Campus meet-up spot
              </label>
              <select
                id="res-spot"
                className="select"
                value={meetupSpot}
                onChange={(e) => setMeetupSpot(e.target.value)}
              >
                {MEETUP_SPOTS.map((spot) => (
                  <option key={spot} value={spot}>
                    {spot}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="res-note">
                Note (optional)
              </label>
              <textarea
                id="res-note"
                className="textarea"
                placeholder="e.g., I can meet right after my 3 PM class."
                value={reserveNote}
                onChange={(e) => setReserveNote(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-accent btn-lg btn-full">
              Send reserve request
            </button>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <Modal
          title={listing.status === 'sold' ? 'Delete sold listing?' : 'Delete listing?'}
          onClose={() => setShowDeleteModal(false)}
        >
          <div className="stack">
            <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
              {listing.status === 'sold'
                ? 'Delete this sold listing? This cannot be undone.'
                : 'This will remove the listing from the marketplace and all saved lists.'}
            </p>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowDeleteModal(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={handleDelete}>
                Delete
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Review Modal */}
      {showReviewModal && (
        <Modal title="Rate your meetup" onClose={() => setShowReviewModal(false)}>
          {reviewSubmitted ? (
            <div className="empty-box" style={{ padding: '20px 8px' }}>
              <div className="empty-icon">
                <CheckCircle2 size={28} />
              </div>
              <h3>Thanks for your review!</h3>
              <p style={{ fontSize: 13 }}>Your rating helps keep the DOrSU marketplace trustworthy.</p>
              <button type="button" className="btn btn-primary" onClick={() => setShowReviewModal(false)}>
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleReviewSubmit} className="stack">
              <div className="field">
                <span className="field-label">Rating</span>
                <div className="row" style={{ gap: 6 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`${n} stars`}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 4,
                        color: n <= rating ? 'var(--rating)' : 'var(--border-strong)',
                      }}
                    >
                      <Star size={30} fill={n <= rating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="field-label">Quick tags</span>
                <div className="row-wrap">
                  {REVIEW_TAGS.map((tag) => {
                    const active = tags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        className={`chip ${active ? 'active' : ''}`}
                        onClick={() =>
                          setTags((prev) =>
                            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
                          )
                        }
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rev-comment">
                  Comment (optional, max 200 chars)
                </label>
                <textarea
                  id="rev-comment"
                  className="textarea"
                  maxLength={200}
                  placeholder="Share how the meetup went..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-lg btn-full">
                Submit review
              </button>
            </form>
          )}
        </Modal>
      )}

      {/* Report Listing Modal */}
      {showReportModal && (
        <Modal title="Report listing" onClose={() => setShowReportModal(false)}>
          <form onSubmit={handleReportSubmit} className="stack">
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Let the UniSell admin team know what is wrong with <strong>{listing.title}</strong>.
            </p>
            <div className="field">
              <span className="field-label">Reason</span>
              <div className="row-wrap">
                {REPORT_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    className={`chip ${reportReason === reason ? 'active' : ''}`}
                    onClick={() => setReportReason(reason)}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="report-details">
                Details (optional)
              </label>
              <textarea
                id="report-details"
                className="textarea"
                maxLength={400}
                placeholder="Share extra context to help admins review this listing..."
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
              />
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowReportModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-danger">
                <Flag size={15} /> Submit report
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
