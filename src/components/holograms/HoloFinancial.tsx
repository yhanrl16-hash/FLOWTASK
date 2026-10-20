import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloFinancial: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="finGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id="coinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#0369a1" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0.95" />
          </linearGradient>

          <linearGradient id="valWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#67e8f9" stopOpacity="0" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#67e8f9" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Outer Revolving Currency Orbit */}
        <g style={{ transformOrigin: '50px 50px' }} className="anim-spin-slow">
          <ellipse
            cx="50"
            cy="50"
            rx="38"
            ry="18"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1.2"
            strokeDasharray="6 10 2 6"
            strokeOpacity="0.6"
            transform="rotate(-25 50 50)"
          />
          {/* Orbiting financial transaction node */}
          <g transform="rotate(-25 50 50)">
            <circle cx="88" cy="50" r="3" fill="#67e8f9" filter="url(#finGlow)" />
            <circle cx="88" cy="50" r="1.5" fill="#ffffff" />
          </g>
        </g>

        {/* Floating Core 3D Holographic Token / Medal (Gentle Floating Motion) */}
        <g className="anim-float">
          {/* Circular Rim / Token */}
          <circle
            cx="50"
            cy="50"
            r="26"
            fill="url(#coinGrad)"
            stroke="#38bdf8"
            strokeWidth="1.8"
            filter="url(#finGlow)"
          />

          {/* Inner concentric ring */}
          <circle
            cx="50"
            cy="50"
            r="20"
            fill="none"
            stroke="#67e8f9"
            strokeWidth="1"
            strokeDasharray="3 2"
            strokeOpacity="0.7"
          />

          {/* Brazilian Real Currency / Dollar Glyph "R$" / "$" */}
          <g filter="url(#finGlow)">
            {/* Vertical dollar spine lines */}
            <line x1="50" y1="36" x2="50" y2="64" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
            
            {/* Dollar / Real S-curve */}
            <path
              d="M 57,41 C 57,38 44,38 44,44 C 44,50 56,48 56,55 C 56,62 43,62 43,59"
              fill="none"
              stroke="#67e8f9"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* Discrete Financial Wave Pulses */}
        <path
          d="M 20,82 Q 35,76 50,82 T 80,82"
          fill="none"
          stroke="url(#valWaveGrad)"
          strokeWidth="1.5"
          className="anim-pulse-glow"
        />

        {/* Ambient value particles */}
        <circle cx="28" cy="34" r="1.5" fill="#67e8f9" opacity="0.6" />
        <circle cx="72" cy="66" r="1.8" fill="#38bdf8" opacity="0.6" />
      </svg>
    </div>
  );
};
