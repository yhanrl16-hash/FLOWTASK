import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloReports: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="reportGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="barGrad1" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="barGrad2" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#67e8f9" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Outer Chart Frame / Axis Grid */}
        <line x1="20" y1="78" x2="82" y2="78" stroke="#38bdf8" strokeWidth="1.5" strokeOpacity="0.8" />
        <line x1="20" y1="20" x2="20" y2="78" stroke="#38bdf8" strokeWidth="1.5" strokeOpacity="0.8" />

        {/* Horizontal grid guide lines */}
        <line x1="20" y1="36" x2="82" y2="36" stroke="#0ea5e9" strokeWidth="0.75" strokeDasharray="2 3" strokeOpacity="0.35" />
        <line x1="20" y1="52" x2="82" y2="52" stroke="#0ea5e9" strokeWidth="0.75" strokeDasharray="2 3" strokeOpacity="0.35" />
        <line x1="20" y1="66" x2="82" y2="66" stroke="#0ea5e9" strokeWidth="0.75" strokeDasharray="2 3" strokeOpacity="0.35" />

        {/* 4 Oscillating Holographic Bars with dynamic CSS animations */}
        {/* Bar 1 */}
        <g style={{ transformOrigin: '30px 78px' }}>
          <rect
            x="26"
            y="48"
            width="10"
            height="30"
            rx="2"
            fill="url(#barGrad1)"
            stroke="#67e8f9"
            strokeWidth="1"
            filter="url(#reportGlow)"
            style={{
              animation: isHovered ? 'holo-bar-grow-1 1.8s ease-in-out infinite' : 'holo-bar-grow-1 3.2s ease-in-out infinite'
            }}
          />
        </g>

        {/* Bar 2 */}
        <g style={{ transformOrigin: '43px 78px' }}>
          <rect
            x="39"
            y="32"
            width="10"
            height="46"
            rx="2"
            fill="url(#barGrad2)"
            stroke="#67e8f9"
            strokeWidth="1"
            filter="url(#reportGlow)"
            style={{
              animation: isHovered ? 'holo-bar-grow-2 2s ease-in-out infinite' : 'holo-bar-grow-2 3.6s ease-in-out 0.4s infinite'
            }}
          />
        </g>

        {/* Bar 3 */}
        <g style={{ transformOrigin: '56px 78px' }}>
          <rect
            x="52"
            y="42"
            width="10"
            height="36"
            rx="2"
            fill="url(#barGrad1)"
            stroke="#67e8f9"
            strokeWidth="1"
            filter="url(#reportGlow)"
            style={{
              animation: isHovered ? 'holo-bar-grow-3 2.1s ease-in-out infinite' : 'holo-bar-grow-3 3.9s ease-in-out 0.8s infinite'
            }}
          />
        </g>

        {/* Bar 4 */}
        <g style={{ transformOrigin: '69px 78px' }}>
          <rect
            x="65"
            y="24"
            width="10"
            height="54"
            rx="2"
            fill="url(#barGrad2)"
            stroke="#67e8f9"
            strokeWidth="1.2"
            filter="url(#reportGlow)"
            style={{
              animation: isHovered ? 'holo-bar-grow-4 1.9s ease-in-out infinite' : 'holo-bar-grow-4 3.4s ease-in-out 0.2s infinite'
            }}
          />
        </g>

        {/* Dynamic Trend Overlay Line connecting peaks */}
        <polyline
          points="31,48 44,32 57,42 70,24"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.5"
          strokeDasharray="3 3"
          strokeOpacity="0.85"
        />
        {/* Peak dots */}
        <circle cx="31" cy="48" r="2.2" fill="#ffffff" />
        <circle cx="44" cy="32" r="2.2" fill="#ffffff" />
        <circle cx="57" cy="42" r="2.2" fill="#ffffff" />
        <circle cx="70" cy="24" r="2.5" fill="#67e8f9" filter="url(#reportGlow)" />
      </svg>
    </div>
  );
};
