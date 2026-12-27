import React from "react";

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#0B1324] shadow-sm">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M5 4.5H12.5C14.7 4.5 16.5 6.3 16.5 8.5C16.5 9.8 15.8 10.9 14.8 11.6C16.1 12.3 17 13.7 17 15.3C17 17.6 15.1 19.5 12.8 19.5H5V4.5Z"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M5 11.8H13.5" stroke="#2563EB" strokeWidth="1.9" />
          <circle cx="19.5" cy="7" r="1.5" fill="#D4AF37" />
          <circle cx="19.5" cy="17" r="1.5" fill="#D4AF37" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="truncate text-sm font-bold tracking-tight text-white">
            Binary School
          </div>
          <div className="truncate text-[11px] font-medium text-[#D4AF37]">
            CS Exam Platform
          </div>
        </div>
      )}
    </div>
  );
};
