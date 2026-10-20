import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloProcesses: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="procGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="pageGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.75" />
          </linearGradient>
          <linearGradient id="pageFront" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.5" />
          </linearGradient>
        </defs>

        {/* Third background document sheet */}
        <rect
          x="30"
          y="18"
          width="44"
          height="58"
          rx="4"
          fill="#0c4a6e"
          fillOpacity="0.35"
          stroke="#0284c7"
          strokeWidth="1"
          strokeOpacity="0.5"
          transform="rotate(6 52 47)"
        />

        {/* Second middle document sheet (Gently swaying) */}
        <g className="anim-page-drift">
          <rect
            x="26"
            y="21"
            width="46"
            height="58"
            rx="4"
            fill="url(#pageGrad)"
            stroke="#38bdf8"
            strokeWidth="1.2"
            strokeOpacity="0.7"
            transform="rotate(-4 49 50)"
          />
          {/* Subtle text lines on middle page */}
          <line x1="32" y1="32" x2="60" y2="30" stroke="#7dd3fc" strokeWidth="1.2" strokeOpacity="0.5" />
          <line x1="32" y1="40" x2="56" y2="38" stroke="#7dd3fc" strokeWidth="1.2" strokeOpacity="0.4" />
        </g>

        {/* First Front Legal Document Sheet (Active Workflow) */}
        <g>
          <rect
            x="24"
            y="24"
            width="48"
            height="60"
            rx="5"
            fill="#082f49"
            fillOpacity="0.75"
            stroke="#38bdf8"
            strokeWidth="1.6"
            strokeOpacity={isHovered ? '1' : '0.85'}
            filter="url(#procGlow)"
          />

          {/* Folded top-right corner */}
          <path
            d="M 60,24 L 72,36 L 60,36 Z"
            fill="#38bdf8"
            fillOpacity="0.5"
            stroke="#67e8f9"
            strokeWidth="1"
          />

          {/* Document Header Bar */}
          <rect x="30" y="32" width="22" height="4" rx="1.5" fill="#67e8f9" />

          {/* Moving Laser / Workflow scanline */}
          <line
            x1="28"
            y1="40"
            x2="68"
            y2="40"
            stroke="#67e8f9"
            strokeWidth="1.4"
            strokeDasharray="6 2"
            className="anim-float"
          />

          {/* Process Content Lines */}
          <line x1="30" y1="48" x2="64" y2="48" stroke="#bae6fd" strokeWidth="1.5" strokeOpacity="0.8" />
          <line x1="30" y1="56" x2="60" y2="56" stroke="#7dd3fc" strokeWidth="1.5" strokeOpacity="0.7" />
          <line x1="30" y1="64" x2="52" y2="64" stroke="#38bdf8" strokeWidth="1.5" strokeOpacity="0.6" />

          {/* Judicial / Administrative Status Stamp */}
          <circle cx="58" cy="71" r="5" fill="none" stroke="#67e8f9" strokeWidth="1.2" strokeOpacity="0.9" />
          <path d="M 56,71 L 58,73 L 61,69" fill="none" stroke="#67e8f9" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
};
