import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloAgreements: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="agrGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id="scalesGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
        </defs>

        {/* Central Stand Base of the Scales */}
        <path d="M 38,82 L 62,82 L 58,74 L 42,74 Z" fill="#0369a1" stroke="#38bdf8" strokeWidth="1.2" />
        <rect x="40" y="80" width="20" height="2" fill="#67e8f9" />

        {/* Central Vertical Pillar with radiant energy beam */}
        <line x1="50" y1="24" x2="50" y2="74" stroke="#38bdf8" strokeWidth="2.5" filter="url(#agrGlow)" />
        <line x1="50" y1="24" x2="50" y2="74" stroke="#ffffff" strokeWidth="1" strokeOpacity="0.8" />

        {/* Top Finial / Judicial Crown */}
        <circle cx="50" cy="22" r="4.5" fill="#67e8f9" filter="url(#agrGlow)" />
        <circle cx="50" cy="22" r="2" fill="#ffffff" />

        {/* Oscillating Crossbeam (Tilt Balance Animation) */}
        <g className="anim-tilt-balance" style={{ transformOrigin: '50px 28px' }}>
          {/* Main Horizontal Beam */}
          <line x1="22" y1="28" x2="78" y2="28" stroke="#67e8f9" strokeWidth="2" strokeLinecap="round" filter="url(#agrGlow)" />
          <circle cx="50" cy="28" r="3" fill="#082f49" stroke="#67e8f9" strokeWidth="1.5" />

          {/* Left Scale Pan Suspension Chords */}
          <line x1="24" y1="28" x2="16" y2="48" stroke="#38bdf8" strokeWidth="0.9" strokeOpacity="0.75" />
          <line x1="24" y1="28" x2="32" y2="48" stroke="#38bdf8" strokeWidth="0.9" strokeOpacity="0.75" />
          {/* Left Pan Dish */}
          <path
            d="M 14,48 Q 24,56 34,48 Z"
            fill="#0284c7"
            fillOpacity="0.6"
            stroke="#67e8f9"
            strokeWidth="1.4"
            filter="url(#agrGlow)"
          />

          {/* Right Scale Pan Suspension Chords */}
          <line x1="76" y1="28" x2="68" y2="48" stroke="#38bdf8" strokeWidth="0.9" strokeOpacity="0.75" />
          <line x1="76" y1="28" x2="84" y2="48" stroke="#38bdf8" strokeWidth="0.9" strokeOpacity="0.75" />
          {/* Right Pan Dish */}
          <path
            d="M 66,48 Q 76,56 86,48 Z"
            fill="#0284c7"
            fillOpacity="0.6"
            stroke="#67e8f9"
            strokeWidth="1.4"
            filter="url(#agrGlow)"
          />
        </g>

        {/* Radiant Agreement Sparkles / Luminous Effect */}
        <g className="anim-pulse-glow">
          <circle cx="24" cy="50" r="1.8" fill="#ffffff" filter="url(#agrGlow)" />
          <circle cx="76" cy="50" r="1.8" fill="#ffffff" filter="url(#agrGlow)" />
          <circle cx="50" cy="52" r="3" fill="#67e8f9" filter="url(#agrGlow)" />
        </g>

        {/* Outer Circular Aura */}
        <circle
          cx="50"
          cy="48"
          r="38"
          fill="none"
          stroke="#0ea5e9"
          strokeWidth="0.8"
          strokeDasharray="4 8"
          strokeOpacity="0.35"
        />
      </svg>
    </div>
  );
};
