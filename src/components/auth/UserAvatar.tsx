import React from 'react';
import type { AuthUser } from '@/components/auth/AuthProvider';

export function UserAvatar({
  user,
  size = 'sm',
}: {
  user: AuthUser;
  size?: 'sm' | 'md';
}) {
  const dimension = size === 'md' ? 'h-8 w-8 text-xs' : 'h-7 w-7 text-[10px]';
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#34C785]/35 bg-[#102018] font-semibold text-[#AEE8CA] ${dimension}`}
    >
      {user.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={user.avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ) : (
        initials || 'U'
      )}
    </span>
  );
}
