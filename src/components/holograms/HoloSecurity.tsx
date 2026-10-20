import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloSecurity: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="secGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#0284c7" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0.8" />
          </linearGradient>

          {/* Laser scanning clip path */}
          <clipPath id="shieldClip">
            <path d="M 50,14 L 80,26 C 80,55 68,76 50,86 C 32,76 20,55 20,26 Z" />
          </clipPath>
        </defs>

        {/* Concentric pulsing security radar aura */}
        <path
          d="M 50,10 L 84,23 C 84,58 71,80 50,91 C 29,80 16,58 16,23 Z"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="0.8"
          strokeDasharray="4 6"
          strokeOpacity="0.35"
          className="anim-pulse-glow"
        />

        {/* Main Solid Shield */}
        <path
          d="M 50,14 L 80,26 C 80,55 68,76 50,86 C 32,76 20,55 20,26 Z"
          fill="url(#shieldGrad)"
          stroke="#38bdf8"
          strokeWidth="1.8"
          strokeOpacity="0.9"
          filter="url(#secGlow)"
        />

        {/* Inner geometric contour */}
        <path
          d="M 50,22 L 72,32 C 72,53 62,69 50,77 C 38,69 28,53 28,32 Z"
          fill="none"
          stroke="#67e8f9"
          strokeWidth="1"
          strokeOpacity="0.6"
        />

        {/* Vertical Holographic Laser Scanning Beam (Moving Up & Down) */}
        <g clipPath="url(#shieldClip)">
          <line
            x1="10"
            y1="50"
            x2="90"
            y2="50"
            stroke="#67e8f9"
            strokeWidth="3"
            filter="url(#secGlow)"
            className="anim-scanline"
          />
          <rect
            x="10"
            y="48"
            width="80"
            height="10"
            fill="url(#shieldGrad)"
            opacity="0.3"
            className="anim-scanline"
          />
        </g>

        {/* Verified Central Lock / Checkmark Emblem */}
        <g filter="url(#secGlow)">
          {/* Padlock Shackle */}
          <path
            d="M 43,45 L 43,38 C 43,34 46,31 50,31 C 54,31 57,34 57,38 L 57,45"
            fill="none"
            stroke="#67e8f9"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Padlock Body */}
          <rect x="39" y="44" width="22" height="18" rx="3.5" fill="#0369a1" stroke="#38bdf8" strokeWidth="1.6" />
          {/* Keyhole or verified glowing check */}
          <path
            d="M 45,53 L 48,56 L 55,49"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Corner alignment nodes */}
        <circle cx="50" cy="14" r="2.5" fill="#67e8f9" />
        <circle cx="50" cy="86" r="2.5" fill="#67e8f9" />
      </svg>
    </div>
  );
};
