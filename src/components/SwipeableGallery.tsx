import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export function SwipeableGallery({
  photos,
  title,
  activeIndex,
  onIndexChange,
  overlay,
  background,
  frameClassName = 'detail-gallery-frame',
  frameStyle,
  emptyFallback,
  showThumbnails = true,
  allowFullscreen = true,
}: {
  photos: string[];
  title: string;
  activeIndex?: number;
  onIndexChange?: (index: number) => void;
  overlay?: React.ReactNode;
  background?: string;
  frameClassName?: string;
  frameStyle?: React.CSSProperties;
  emptyFallback?: React.ReactNode;
  showThumbnails?: boolean;
  allowFullscreen?: boolean;
}) {
  const [internalIndex, setInternalIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const lightboxTrackRef = useRef<HTMLDivElement | null>(null);
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startScroll: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScroll: 0, moved: false });
  const lightboxDrag = useRef<{
    active: boolean;
    startX: number;
    startScroll: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScroll: 0, moved: false });

  const currentIndex = activeIndex ?? internalIndex;
  const safeIndex = photos.length > 0 ? Math.min(currentIndex, photos.length - 1) : 0;

  const setIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, Math.max(0, photos.length - 1)));
    if (activeIndex === undefined) {
      setInternalIndex(clamped);
    }
    onIndexChange?.(clamped);
  };

  const scrollTrackTo = (
    el: HTMLDivElement | null,
    idx: number,
    behavior: ScrollBehavior = 'smooth',
  ) => {
    if (!el) return;
    const width = el.clientWidth;
    if (width <= 0) return;
    el.scrollTo({ left: idx * width, behavior });
  };

  const goTo = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, photos.length - 1));
    setIndex(clamped);
    scrollTrackTo(trackRef.current, clamped, 'smooth');
    if (lightboxOpen) {
      scrollTrackTo(lightboxTrackRef.current, clamped, 'smooth');
    }
  };

  // Sync thumbnail into view when swiping
  useEffect(() => {
    const btn = thumbRefs.current[safeIndex];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [safeIndex]);

  // Reset scroll when photo set changes (e.g. navigating to another listing)
  const photosKey = photos.join('|').slice(0, 120) + ':' + photos.length;
  useEffect(() => {
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
    setIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photosKey]);

  // Align lightbox scroll when opened & handle keyboard shortcuts
  useEffect(() => {
    if (!lightboxOpen) return;
    const frame = requestAnimationFrame(() => {
      scrollTrackTo(lightboxTrackRef.current, safeIndex, 'auto');
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowRight') goTo(safeIndex + 1);
      else if (e.key === 'ArrowLeft') goTo(safeIndex - 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightboxOpen, safeIndex]);

  const handleTrackScroll = (el: HTMLDivElement | null) => {
    if (!el || photos.length <= 1) return;
    const width = el.clientWidth;
    if (width <= 0) return;
    const next = Math.round(el.scrollLeft / width);
    if (next !== safeIndex && next >= 0 && next < photos.length) {
      setIndex(next);
    }
  };

  const makePointerHandlers = (
    ref: React.MutableRefObject<HTMLDivElement | null>,
    stateRef: React.MutableRefObject<{
      active: boolean;
      startX: number;
      startScroll: number;
      moved: boolean;
    }>,
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || photos.length <= 1) return;
      const el = ref.current;
      if (!el) return;
      stateRef.current = {
        active: true,
        startX: e.clientX,
        startScroll: el.scrollLeft,
        moved: false,
      };
      el.classList.add('is-dragging');
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!stateRef.current.active) return;
      const el = ref.current;
      if (!el) return;
      const dx = e.clientX - stateRef.current.startX;
      if (Math.abs(dx) > 6) stateRef.current.moved = true;
      el.scrollLeft = stateRef.current.startScroll - dx;
    },
    onPointerUp: () => {
      if (!stateRef.current.active) return;
      const el = ref.current;
      stateRef.current.active = false;
      if (!el) return;
      el.classList.remove('is-dragging');
      const width = el.clientWidth;
      if (width > 0) {
        const nearest = Math.round(el.scrollLeft / width);
        scrollTrackTo(el, Math.max(0, Math.min(nearest, photos.length - 1)), 'smooth');
      }
    },
    onPointerLeave: () => {
      if (!stateRef.current.active) return;
      const el = ref.current;
      stateRef.current.active = false;
      if (el) el.classList.remove('is-dragging');
    },
  });

  const mainDrag = makePointerHandlers(trackRef, dragState);
  const fullDrag = makePointerHandlers(lightboxTrackRef, lightboxDrag);

  if (photos.length === 0) {
    return (
      <div
        className={`card ${frameClassName} swipe-gallery-frame`}
        style={{ background, ...frameStyle }}
      >
        {overlay}
        <div className="swipe-gallery-empty">{emptyFallback}</div>
      </div>
    );
  }

  return (
    <>
      <div
        className={`card ${frameClassName} swipe-gallery-frame`}
        style={{ background, ...frameStyle }}
      >
        {overlay}

        <div
          ref={trackRef}
          className="swipe-gallery-track"
          aria-label={`${title} photos`}
          onScroll={() => handleTrackScroll(trackRef.current)}
          {...mainDrag}
        >
          {photos.map((src, idx) => (
            <div
              key={`${idx}-${src.slice(-16)}`}
              className="swipe-gallery-slide"
              onClick={() => {
                if (dragState.current.moved) {
                  dragState.current.moved = false;
                  return;
                }
                if (allowFullscreen) setLightboxOpen(true);
              }}
              role={allowFullscreen ? 'button' : undefined}
              tabIndex={allowFullscreen ? 0 : undefined}
              aria-label={allowFullscreen ? `View photo ${idx + 1} full screen` : undefined}
              onKeyDown={
                allowFullscreen
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setLightboxOpen(true);
                      }
                    }
                  : undefined
              }
            >
              <img
                src={src}
                alt={`${title} photo ${idx + 1} of ${photos.length}`}
                draggable={false}
              />
            </div>
          ))}
        </div>

        {photos.length > 1 && (
          <>
            <button
              type="button"
              className="swipe-gallery-arrow left"
              aria-label="Previous photo"
              disabled={safeIndex === 0}
              onClick={(e) => {
                e.stopPropagation();
                goTo(safeIndex - 1);
              }}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="swipe-gallery-arrow right"
              aria-label="Next photo"
              disabled={safeIndex === photos.length - 1}
              onClick={(e) => {
                e.stopPropagation();
                goTo(safeIndex + 1);
              }}
            >
              <ChevronRight size={20} />
            </button>

            <div className="swipe-gallery-dots" role="tablist" aria-label="Choose photo">
              {photos.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`Photo ${idx + 1}`}
                  className={`swipe-gallery-dot ${idx === safeIndex ? 'active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    goTo(idx);
                  }}
                />
              ))}
            </div>

            <span className="sample-badge swipe-gallery-counter">
              {safeIndex + 1} / {photos.length}
            </span>
          </>
        )}
      </div>

      {showThumbnails && photos.length > 1 && (
        <div className="swipe-gallery-thumbs">
          {photos.map((src, idx) => (
            <button
              key={idx}
              ref={(el) => {
                thumbRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => goTo(idx)}
              className={`swipe-gallery-thumb ${idx === safeIndex ? 'active' : ''}`}
              aria-label={`Show photo ${idx + 1}`}
            >
              <img src={src} alt={`Thumbnail ${idx + 1}`} draggable={false} />
            </button>
          ))}
        </div>
      )}

      {lightboxOpen && (
        <div
          className="swipe-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} photo viewer`}
          onClick={() => setLightboxOpen(false)}
        >
          <div className="swipe-lightbox-top" onClick={(e) => e.stopPropagation()}>
            <span className="swipe-lightbox-count">
              {safeIndex + 1} / {photos.length}
            </span>
            <button
              type="button"
              className="swipe-lightbox-close"
              aria-label="Close photo viewer"
              onClick={() => setLightboxOpen(false)}
            >
              <X size={22} />
            </button>
          </div>

          <div
            ref={lightboxTrackRef}
            className="swipe-lightbox-track"
            onClick={(e) => e.stopPropagation()}
            onScroll={() => handleTrackScroll(lightboxTrackRef.current)}
            {...fullDrag}
          >
            {photos.map((src, idx) => (
              <div key={idx} className="swipe-lightbox-slide">
                <img
                  src={src}
                  alt={`${title} photo ${idx + 1} of ${photos.length}`}
                  draggable={false}
                />
              </div>
            ))}
          </div>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                className="swipe-lightbox-arrow left"
                aria-label="Previous photo"
                disabled={safeIndex === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  goTo(safeIndex - 1);
                }}
              >
                <ChevronLeft size={26} />
              </button>
              <button
                type="button"
                className="swipe-lightbox-arrow right"
                aria-label="Next photo"
                disabled={safeIndex === photos.length - 1}
                onClick={(e) => {
                  e.stopPropagation();
                  goTo(safeIndex + 1);
                }}
              >
                <ChevronRight size={26} />
              </button>
              <div className="swipe-gallery-dots swipe-lightbox-dots" onClick={(e) => e.stopPropagation()}>
                {photos.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Photo ${idx + 1}`}
                    className={`swipe-gallery-dot ${idx === safeIndex ? 'active' : ''}`}
                    onClick={() => goTo(idx)}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
