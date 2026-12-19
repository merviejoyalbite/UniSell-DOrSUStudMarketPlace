import React from 'react';
import { getInitials } from '../utils/helpers';

export function Avatar({
  name,
  photo,
  size = 44,
}: {
  name: string;
  photo?: string | null;
  size?: number;
}) {
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(12, Math.round(size * 0.36)),
      }}
      aria-label={name}
    >
      {photo ? <img src={photo} alt={name} /> : getInitials(name)}
    </span>
  );
}
