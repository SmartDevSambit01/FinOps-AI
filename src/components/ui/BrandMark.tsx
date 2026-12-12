import React from 'react';

interface BrandMarkProps {
  className?: string;
  variant?: 'forest' | 'inverse';
}

/** Geometric FinOps AI mark matching /favicon.svg. */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'h-7 w-7',
  variant = 'forest',
}) => {
  const bg = variant === 'inverse' ? '#ffffff' : '#003c33';
  const fg = variant === 'inverse' ? '#17171c' : '#ffffff';

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" rx="8" fill={bg} />
      <rect x="8.5" y="8" width="3.4" height="16" rx="1.7" fill={fg} />
      <rect x="8.5" y="8" width="15" height="3.2" rx="1.6" fill={fg} />
      <rect x="8.5" y="14.4" width="11.2" height="3.2" rx="1.6" fill={fg} />
      <circle cx="21.3" cy="21.8" r="2.2" fill="#ff7759" />
    </svg>
  );
};
