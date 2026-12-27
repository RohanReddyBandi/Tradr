// Small inline SVG icons. They use `currentColor`, so a text color class
// (like text-white) colors them.

export function LogoIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <line x1="6" y1="3" x2="6" y2="19" stroke="#3ddc97" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="3.5" y="7" width="5" height="8" rx="1.2" fill="#3ddc97" />
      <line x1="16" y1="3" x2="16" y2="19" stroke="#ef5b52" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="13.5" y="8" width="5" height="8" rx="1.2" fill="#ef5b52" />
    </svg>
  )
}

export function SwipeIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="6.5" y="3" width="11" height="18" rx="2.5" />
      <line x1="10" y1="7" x2="14" y2="7" strokeLinecap="round" />
    </svg>
  )
}

export function LearnIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="3.5" y="4.5" width="8" height="15" rx="1.5" />
      <rect x="12.5" y="4.5" width="8" height="15" rx="1.5" />
    </svg>
  )
}

export function ProfileIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="8.2" r="4" />
      <path d="M4.5 20c.9-3.6 3.9-5.4 7.5-5.4s6.6 1.8 7.5 5.4" />
    </svg>
  )
}

export function ShareIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15V3.5M7.8 7.5L12 3.3l4.2 4.2" />
      <path d="M7 11H5.5v9.5h13V11H17" />
    </svg>
  )
}

export function BackIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  )
}
