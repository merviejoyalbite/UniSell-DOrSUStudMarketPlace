import React, { useEffect, useState } from 'react';
import { ArrowLeft, ImagePlus, Trash2, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { CATEGORIES, CONDITIONS, MEETUP_SPOTS } from '../types';
import type { Category, Condition, ImageSource } from '../types';
import {
  compressImageFile,
  validateDescription,
  validatePrice,
  validateTitle,
} from '../utils/helpers';

export function PostListingPage({
  editId,
  onBack,
  onPublished,
}: {
  editId?: number | null;
  onBack: () => void;
  onPublished: (listingId: number) => void;
}) {
  const { db, user, createListing, updateListing } = useStore();
  const { showToast } = useToast();
  const existing = editId ? db.listings.find((l) => l.id === editId) : undefined;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [category, setCategory] = useState<Category>(existing?.category ?? CATEGORIES[0]);
  const [condition, setCondition] = useState<Condition>(existing?.condition ?? 'Used');
  const [meetupSpot, setMeetupSpot] = useState<string>(existing?.meetupSpot ?? MEETUP_SPOTS[0]);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [images, setImages] = useState<string[]>(
    existing?.images?.length ? existing.images : existing?.image ? [existing.image] : [],
  );
  const [imageSources, setImageSources] = useState<ImageSource[]>(
    existing?.imageSources ?? [],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (existing && user && existing.sellerId !== user.id) {
      showToast('You can only edit your own listings.', 'error');
      onBack();
    }
  }, [existing, user, showToast, onBack]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    const remainingSlots = Math.max(0, 5 - images.length);
    if (remainingSlots === 0) {
      showToast('You can upload up to 5 photos per listing.', 'error');
      e.target.value = '';
      return;
    }
    const batch = files.slice(0, remainingSlots);
    const trimmedCount = files.length - batch.length;
    try {
      const processed: string[] = [];
      let skippedOversized = 0;
      for (const file of batch) {
        let dataUrl = await compressImageFile(file, 500, 0.55);
        if (dataUrl.length > 150000) {
          dataUrl = await compressImageFile(file, 380, 0.45);
        }
        if (dataUrl.length > 150000) {
          skippedOversized += 1;
          continue;
        }
        processed.push(dataUrl);
      }
      if (processed.length > 0) {
        setImages((prev) => [...prev, ...processed]);
        setImageSources((prev) => [...prev, ...processed.map((): ImageSource => 'gallery')]);
        setErrors((prev) => ({ ...prev, images: '' }));
      }
      if (trimmedCount > 0) {
        showToast('Up to 5 photos are saved per listing so they sync fast across devices.', 'info');
      } else if (skippedOversized > 0) {
        showToast(
          `${skippedOversized} photo${skippedOversized > 1 ? 's were' : ' was'} too large to upload. Try a smaller image.`,
          'error',
        );
      }
    } catch {
      showToast('Could not read one or more selected images.', 'error');
    }
    e.target.value = '';
  };

  const makeCover = (idx: number) => {
    setImages((prev) => [prev[idx], ...prev.filter((_, i) => i !== idx)]);
    setImageSources((prev) => {
      if (!prev.length) return prev;
      return [prev[idx] ?? 'gallery', ...prev.filter((_, i) => i !== idx)];
    });
  };

  const removePhoto = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
    setImageSources((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErr: Record<string, string> = {};
    const tErr = validateTitle(title);
    if (tErr) nextErr.title = tErr;
    const pNum = Number(price);
    const pErr = validatePrice(pNum);
    if (pErr) nextErr.price = pErr;
    const dErr = validateDescription(description);
    if (dErr) nextErr.description = dErr;
    if (images.length === 0) {
      nextErr.images = 'Add at least 1 photo of your item.';
    }

    if (Object.keys(nextErr).length > 0) {
      setErrors(nextErr);
      return;
    }

    const payload = {
      title,
      price: pNum,
      category,
      condition,
      meetupSpot,
      description,
      images,
      imageSources,
      imageType: existing?.imageType === 'sample' && images[0] === existing.image ? 'sample' : null,
    } as const;

    const res = existing ? updateListing(existing.id, payload) : createListing(payload);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    const isAdmin = user?.role === 'admin';
    if (existing) {
      const wasDeclined = existing.approvalStatus === 'declined' && !isAdmin;
      showToast(
        wasDeclined
          ? 'Updated and resubmitted for admin review!'
          : 'Listing updated!',
        'success',
      );
    } else {
      showToast(
        isAdmin
          ? 'Listing published!'
          : 'Submitted! Waiting for admin approval before going live.',
        'success',
      );
    }
    onPublished(res.listing.id);
  };

  return (
    <div className="container container-narrow stack-lg">
      <div className="row">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
          <ArrowLeft size={18} />
        </button>
        <div>
          <span className="eyebrow">{existing ? 'Edit Listing' : 'Sell an item'}</span>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>
            {existing ? 'Update your listing' : 'Post a listing'}
          </h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card-solid stack-lg">
        {/* Photos */}
        <div className="field">
          <span className="field-label">Photos ({images.length} / 5)</span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Add up to 5 photos. Tap the star to choose your cover photo.
          </span>
          <div className="row-wrap" style={{ gap: 12 }}>
            {images.map((src, idx) => (
              <div
                key={idx}
                style={{
                  width: 112,
                  height: 112,
                  borderRadius: 16,
                  overflow: 'hidden',
                  position: 'relative',
                  border: idx === 0 ? '2px solid var(--primary)' : '1px solid var(--border)',
                }}
              >
                <img src={src} alt={`Upload ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                {idx === 0 && (
                  <span className="sample-badge" style={{ top: 6, bottom: 'auto', left: 6 }}>
                    Cover
                  </span>
                )}
                <div style={{ position: 'absolute', bottom: 4, right: 4, display: 'flex', gap: 4 }}>
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => makeCover(idx)}
                      title="Make cover"
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(15,35,48,0.75)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Star size={12} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removePhoto(idx)}
                    title="Remove photo"
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      border: 'none',
                      background: 'rgba(179,38,30,0.85)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}

            <label
              style={{
                width: 112,
                height: 112,
                borderRadius: 16,
                border: '2px dashed var(--border-strong)',
                background: 'var(--primary-light)',
                color: 'var(--primary)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <ImagePlus size={22} />
              Add photos
              <input
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={handleFileChange}
              />
            </label>
          </div>
          {errors.images && <span className="field-error">{errors.images}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="post-title">
            Title
          </label>
          <input
            id="post-title"
            className="input"
            placeholder="e.g., Casio fx-991EX Scientific Calculator"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setErrors((p) => ({ ...p, title: '' }));
            }}
          />
          {errors.title && <span className="field-error">{errors.title}</span>}
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="post-price">
              Price (₱)
            </label>
            <input
              id="post-price"
              type="number"
              min="1"
              step="1"
              className="input"
              placeholder="450"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setErrors((p) => ({ ...p, price: '' }));
              }}
            />
            {errors.price && <span className="field-error">{errors.price}</span>}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="post-category">
              Category
            </label>
            <select
              id="post-category"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="post-condition">
              Condition
            </label>
            <select
              id="post-condition"
              className="select"
              value={condition}
              onChange={(e) => setCondition(e.target.value as Condition)}
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="post-spot">
              Campus meet-up spot
            </label>
            <select
              id="post-spot"
              className="select"
              value={meetupSpot}
              onChange={(e) => setMeetupSpot(e.target.value)}
            >
              {MEETUP_SPOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="post-desc">
            Description
          </label>
          <textarea
            id="post-desc"
            className="textarea"
            placeholder="Describe condition, included accessories, or preferred meetup times."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setErrors((p) => ({ ...p, description: '' }));
            }}
          />
          {errors.description && <span className="field-error">{errors.description}</span>}
        </div>

        {user?.role !== 'admin' && (
          <div
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
              background: 'var(--primary-light)',
              padding: '10px 14px',
              borderRadius: 12,
            }}
          >
            Listings posted by students are reviewed by a UniSell admin before appearing on the
            marketplace feed.
          </div>
        )}

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Cancel
          </button>
          <button type="submit" className="btn btn-accent btn-lg">
            {existing
              ? existing.approvalStatus === 'declined' && user?.role !== 'admin'
                ? 'Save & resubmit'
                : 'Save changes'
              : user?.role === 'admin'
                ? 'Publish listing'
                : 'Submit for review'}
          </button>
        </div>
      </form>
    </div>
  );
}
