import React from 'react';

/** The open ring from osaidefense.org, for navy backgrounds. The circle never closes. */
const OsaiLogo = ({ size, className }: { size: number, className?: string }) =>
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className={className}>
    <path d="M20 4.5a15.5 15.5 0 1 1-13.4 7.7" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    <circle cx="6.6" cy="12.2" r="3.1" fill="#5b8cff" />
    <circle cx="20" cy="20" r="4.2" fill="currentColor" />
    <circle cx="12.3" cy="5.9" r="1.7" fill="#5b8cff" />
  </svg>;

export default OsaiLogo;
