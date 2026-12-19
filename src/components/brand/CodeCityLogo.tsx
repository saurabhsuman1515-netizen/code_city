import React from 'react';
import { cn } from '@/lib/utils';

interface CodeCityLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function CodeCityLogo({
  className,
  size = 'md',
  showTagline = false,
}: CodeCityLogoProps) {
  const iconSize = size === 'sm' ? 24 : size === 'lg' ? 38 : 28;
  const textSize =
    size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-[26px]' : 'text-[18px]';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="9"
          fill="#0B110E"
          stroke="#1F9D68"
          strokeOpacity="0.32"
        />
        <path d="M20 31V18.5" stroke="#34C785" strokeWidth="2.1" strokeLinecap="round" />
        <path
          d="M20 24.5L13.5 19V15.5"
          stroke="#1F9D68"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20 22.8L26.5 17.5V14"
          stroke="#4BA6A8"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="10.5" y="11" width="5.5" height="5" rx="1.2" fill="#1F9D68" />
        <rect x="17.2" y="7.5" width="5.6" height="6" rx="1.2" fill="#34C785" />
        <rect x="24" y="9.8" width="5.4" height="4.8" rx="1.2" fill="#4BA6A8" />
        <circle cx="29.4" cy="8.2" r="1.6" fill="#D4A853" />
        <path
          d="M12.5 31H27.5"
          stroke="#9BAE9F"
          strokeOpacity="0.5"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            'font-display font-semibold tracking-[0.06em] text-[#F3F7F4]',
            textSize
          )}
        >
          CODECITY
        </span>
        {showTagline && (
          <span className="mt-1 text-[11px] tracking-[0.02em] text-[#9BAE9F]">
            Every Codebase Has a Living Story.
          </span>
        )}
      </div>
    </div>
  );
}
