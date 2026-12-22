import React from 'react';

export function SyncProgressBar({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div className="sync-progress-bar" aria-hidden="true">
      <div className="sync-progress-indicator" />
    </div>
  );
}

export function ListingGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="listings-grid" aria-busy="true" aria-label="Loading listings">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="listing-card skeleton-card" aria-hidden="true">
          <div className="listing-media skeleton-block" />
          <div className="listing-body">
            <div className="skeleton-line skeleton-block" style={{ width: '48%', height: 19 }} />
            <div className="skeleton-line skeleton-block" style={{ width: '92%', height: 14, marginTop: 4 }} />
            <div className="skeleton-line skeleton-block" style={{ width: '68%', height: 14 }} />
            <div className="skeleton-line skeleton-block" style={{ width: '74%', height: 11, marginTop: 6 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListRowsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="stack-sm" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card-solid row" style={{ gap: 12 }} aria-hidden="true">
          <div
            className="skeleton-block"
            style={{ width: 56, height: 56, borderRadius: 12, flexShrink: 0 }}
          />
          <div className="stack-sm" style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <div className="skeleton-line skeleton-block" style={{ width: '46%', height: 15 }} />
            <div className="skeleton-line skeleton-block" style={{ width: '78%', height: 12 }} />
          </div>
        </div>
      ))}
    </div>
  );
}
