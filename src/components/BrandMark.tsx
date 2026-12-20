import React from 'react';

export function BrandMark({
  onClick,
  compact = false,
}: {
  onClick?: () => void;
  compact?: boolean;
}) {
  return (
    <button type="button" className="brand-row" onClick={onClick}>
      <span className="brand-mark">
        <img src="/icon.png" alt="UniSell logo" referrerPolicy="no-referrer" />
      </span>
      {!compact && (
        <span>
          <span className="brand-title" style={{ display: 'block' }}>
            UniSell
          </span>
          <span className="brand-sub" style={{ display: 'block' }}>
            DOrSU student marketplace
          </span>
        </span>
      )}
    </button>
  );
}
