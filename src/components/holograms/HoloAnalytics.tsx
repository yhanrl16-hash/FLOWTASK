import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloAnalytics: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="anaGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id="chartAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0369a1" stopOpacity="0.02" />
          </linearGradient>

          <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#67e8f9" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
        </defs>

        {/* Coordinate Grid */}
        <line x1="18" y1="80" x2="84" y2="80" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.7" />
        <line x1="18" y1="20" x2="18" y2="80" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.7" />

        {/* Horizontal Dash Guides */}
        <line x1="18" y1="62" x2="84" y2="62" stroke="#0284c7" strokeWidth="0.75" strokeDasharray="2 3" strokeOpacity="0.3" />
        <line x1="18" y1="44" x2="84" y2="44" stroke="#0284c7" strokeWidth="0.75" strokeDasharray="2 3" strokeOpacity="0.3" />
        <line x1="18" y1="26" x2="84" y2="26" stroke="#0284c7" strokeWidth="0.75" strokeDasharray="2 3" strokeOpacity="0.3" />

        {/* Shaded Area Below Line */}
        <path
          d="M 22,74 C 36,70 42,56 54,50 C 66,44 72,28 80,24 L 80,80 L 22,80 Z"
          fill="url(#chartAreaGrad)"
        />

        {/* Animated Ascending Trend Curve (Continously drawn / streaming) */}
        <path
          d="M 22,74 C 36,70 42,56 54,50 C 66,44 72,28 80,24"
          fill="none"
          stroke="url(#lineGrad)"
          strokeWidth="2.5"
          strokeLinecap="round"
          filter="url(#anaGlow)"
          strokeDasharray="120"
          strokeDashoffset="0"
          style={{
            animation: isHovered ? 'holo-data-stream 2s linear infinite' : 'holo-data-stream 4.5s linear infinite'
          }}
        />

        {/* Milestone Indicator Nodes along the curve */}
        <circle cx="22" cy="74" r="2.2" fill="#38bdf8" />
        <circle cx="54" cy="50" r="2.8" fill="#67e8f9" filter="url(#anaGlow)" />
        
        {/* Peak indicator with expanding target radar wave */}
        <g>
          <circle cx="80" cy="24" r="7" fill="none" stroke="#67e8f9" strokeWidth="1" strokeDasharray="2 2" className="anim-pulse-glow" />
          <circle cx="80" cy="24" r="3.5" fill="#ffffff" filter="url(#anaGlow)" />
          {/* Ascending arrow head */}
          <path d="M 75,20 L 82,22 L 80,29" fill="none" stroke="#67e8f9" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
};
