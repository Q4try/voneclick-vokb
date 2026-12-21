import React from 'react';
import { useApp } from '../context/AppContext';

export const OrgLogo: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'md' }) => {
  const { org } = useApp();
  const dim = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-11 h-11';

  if (org.logoUrl) {
    return (
      <img
        src={org.logoUrl}
        alt={`Логотип ${org.shortName}`}
        className={`${dim} rounded-xl object-contain bg-white p-1 border border-slate-200 shadow-xs shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dim} rounded-xl bg-brand text-white flex items-center justify-center shadow-sm shrink-0`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="w-7 h-7" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M20 4L33 9.5V19.5C33 27.5 27.4 33.8 20 36C12.6 33.8 7 27.5 7 19.5V9.5L20 4Z"
          stroke="currentColor"
          strokeWidth="2.4"
          fill="rgba(255,255,255,0.12)"
        />
        <rect x="17.2" y="12" width="5.6" height="15" rx="1.4" fill="currentColor" />
        <rect x="12.5" y="16.7" width="15" height="5.6" rx="1.4" fill="currentColor" />
      </svg>
    </div>
  );
};
