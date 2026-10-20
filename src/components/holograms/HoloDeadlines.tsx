import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloDeadlines: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="calGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id="calGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0c4a6e" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0.9" />
          </linearGradient>
        </defs>

        {/* Calendar Body Base */}
        <rect
          x="18"
          y="22"
          width="64"
          height="62"
          rx="6"
          fill="url(#calGrad)"
          stroke="#38bdf8"
          strokeWidth="1.6"
          filter="url(#calGlow)"
        />

        {/* Top Header Bar */}
        <path
          d="M 18,28 C 18,24.7 20.7,22 24,22 L 76,22 C 79.3,22 82,24.7 82,28 L 82,36 L 18,36 Z"
          fill="#0284c7"
          fillOpacity="0.75"
        />

        {/* Binder Rings */}
        <rect x="30" y="16" width="4" height="10" rx="2" fill="#67e8f9" stroke="#ffffff" strokeWidth="0.8" />
        <rect x="66" y="16" width="4" height="10" rx="2" fill="#67e8f9" stroke="#ffffff" strokeWidth="0.8" />

        {/* Digital Deadline Number "15" (Judicial Prazo Fatal / Liminar) */}
        <text
          x="50"
          y="62"
          textAnchor="middle"
          fontSize="24"
          fontWeight="bold"
          fontFamily="sans-serif"
          fill="#ffffff"
          filter="url(#calGlow)"
          className="select-none tracking-tight"
        >
          15
        </text>

        {/* "DIAS" or Subtitle label */}
        <text
          x="50"
          y="74"
          textAnchor="middle"
          fontSize="8"
          fontWeight="600"
          letterSpacing="1.5"
          fill="#67e8f9"
          className="select-none uppercase"
        >
          PRAZO
        </text>

        {/* Rotating Radar / Countdown Ring around the Day */}
        <g style={{ transformOrigin: '50px 58px' }} className="anim-spin-slow">
          <circle
            cx="50"
            cy="58"
            r="22"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1"
            strokeDasharray="6 14"
            strokeOpacity="0.7"
          />
          <circle cx="72" cy="58" r="2.5" fill="#67e8f9" filter="url(#calGlow)" />
        </g>

        {/* Critical alert flashing indicator */}
        <circle cx="73" cy="29" r="3" fill="#38bdf8" className="anim-pulse-glow" filter="url(#calGlow)" />
      </svg>
    </div>
  );
};
