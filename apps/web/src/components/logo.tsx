import { Suspense } from 'react';

/**
 * EnterpriseX hexagon logo.
 * Renders an inline SVG hexagon so it stays crisp at any size and
 * requires no external image assets.
 */
export function Logo({ className = '', size = 32 }: { className?: string; size?: number }) {
  return (
    <div className={`inline-block ${className}`}>
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1d4ed8" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
        </defs>
        <polygon points="16,2 30,7 30,25 16,30 2,25 2,7" fill="url(#logoGradient)" />
        <text
          x="16"
          y="21"
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
          fontWeight="800"
          fontSize="10"
          textAnchor="middle"
          fill="#ffffff"
          letterSpacing="0.5"
        >
          EX
        </text>
      </svg>
    </div>
  );
}

export default Logo;
