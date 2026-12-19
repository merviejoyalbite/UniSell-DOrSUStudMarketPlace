import React, { useState } from 'react';
import { Heart, MapPin, Camera } from 'lucide-react';
import type { Listing } from '../types';
import { formatPeso, formatRelativeDate } from '../utils/helpers';
import { CategoryIcon, getCategoryStyle } from './CategoryMeta';

export function ListingCard({
  listing,
  saved,
  onToggleSave,
  onOpen,
  showSoldRibbon = true,
}: {
  listing: Listing;
  saved: boolean;
  onToggleSave: (e: React.MouseEvent) => void;
  onOpen: () => void;
  showSoldRibbon?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const catStyle = getCategoryStyle(listing.category);
  const cover = listing.image || listing.images?.[0] || null;
  const isSample = listing.imageType === 'sample';
  const fromCamera = listing.imageSources?.[0] === 'camera';

  return (
    <div
      className="listing-card"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="listing-media" style={{ background: catStyle.tint }}>
        {cover && !imgFailed ? (
          <img
            src={cover}
            alt={listing.title}
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <span style={{ color: catStyle.color }}>
            <CategoryIcon category={listing.category} size={42} />
          </span>
        )}

        {listing.status === 'reserved' && (
          <span className="badge badge-reserved status-corner">Reserved</span>
        )}

        {listing.status === 'sold' && showSoldRibbon && (
          <div className="sold-ribbon">
            <span>SOLD</span>
          </div>
        )}

        {fromCamera && !isSample && cover && !imgFailed && (
          <span className="sample-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Camera size={10} /> Camera
          </span>
        )}

        <button
          type="button"
          className={`heart-btn ${saved ? 'saved' : ''}`}
          aria-label={saved ? 'Remove from saved' : 'Save item'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(e);
          }}
        >
          <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="listing-body">
        <span className="listing-price">{formatPeso(listing.price)}</span>
        <span className="listing-title">{listing.title}</span>
        <span className="listing-meta">
          <MapPin size={12} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {listing.meetupSpot}
          </span>
        </span>
        <div className="listing-footer">
          <span style={{ color: catStyle.color, fontWeight: 600 }}>
            {listing.category} · {listing.condition}
          </span>
          <span>{formatRelativeDate(listing.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}
