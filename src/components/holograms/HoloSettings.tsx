import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloSettings: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="gearGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* 1. Primary Big Gear (Clockwise Continuous Rotation) */}
        <g
          className="anim-spin-gear"
          style={{
            transformOrigin: '42px 42px',
            animationDuration: isHovered ? '4s' : '9s'
          }}
        >
          {/* Outer Gear Outline with 8 Teeth */}
          <path
            d="
              M 39,18 L 45,18 L 46,23 L 51,25 L 56,21 L 60,25 L 56,30 L 58,35 L 63,36 L 63,42 L 58,43 L 56,48 L 60,53 L 56,57 L 51,53 L 46,55 L 45,60 L 39,60 L 38,55 L 33,53 L 28,57 L 24,53 L 28,48 L 26,43 L 21,42 L 21,36 L 26,35 L 28,30 L 24,25 L 28,21 L 33,25 L 38,23 Z
            "
            fill="#082f49"
            fillOpacity="0.75"
            stroke="#38bdf8"
            strokeWidth="1.6"
            filter="url(#gearGlow)"
          />

          {/* Inner ring */}
          <circle cx="42" cy="42" r="14" fill="none" stroke="#67e8f9" strokeWidth="1.2" strokeOpacity="0.8" />
          <circle cx="42" cy="42" r="6" fill="#0284c7" stroke="#ffffff" strokeWidth="1.5" />

          {/* Spokes / Cross arms */}
          <line x1="42" y1="28" x2="42" y2="56" stroke="#67e8f9" strokeWidth="1" strokeOpacity="0.7" />
          <line x1="28" y1="42" x2="56" y2="42" stroke="#67e8f9" strokeWidth="1" strokeOpacity="0.7" />
        </g>

        {/* 2. Secondary Smaller Interlocking Gear (Counter-Clockwise Rotation) */}
        <g
          className="anim-spin-gear-reverse"
          style={{
            transformOrigin: '70px 68px',
            animationDuration: isHovered ? '2.8s' : '6.3s'
          }}
        >
          <path
            d="
              M 68,52 L 72,52 L 73,55 L 77,57 L 80,54 L 83,57 L 80,60 L 82,64 L 85,65 L 85,69 L 82,70 L 80,74 L 83,77 L 80,80 L 77,77 L 73,79 L 72,82 L 68,82 L 67,79 L 63,77 L 60,80 L 57,77 L 60,74 L 58,70 L 55,69 L 55,65 L 58,64 L 60,60 L 57,57 L 60,54 L 63,57 L 67,55 Z
            "
            fill="#03496e"
            fillOpacity="0.8"
            stroke="#67e8f9"
            strokeWidth="1.4"
            filter="url(#gearGlow)"
          />
          <circle cx="70" cy="67" r="9" fill="none" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.7" />
          <circle cx="70" cy="67" r="4" fill="#0284c7" stroke="#ffffff" strokeWidth="1" />
        </g>

        {/* Subtle holographic calibration arc */}
        <circle
          cx="42"
          cy="42"
          r="26"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="0.8"
          strokeDasharray="4 8"
          strokeOpacity="0.4"
        />
      </svg>
    </div>
  );
};
