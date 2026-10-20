import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloDocuments: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="folderGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id="folderBackGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0369a1" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#0c4a6e" stopOpacity="0.9" />
          </linearGradient>

          <linearGradient id="contractGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.6" />
          </linearGradient>
        </defs>

        {/* Back folder body */}
        <path
          d="M 18,34 L 38,34 L 46,42 L 82,42 C 84,42 86,44 86,46 L 86,76 C 86,78 84,80 82,80 L 18,80 C 16,80 14,78 14,76 L 14,38 C 14,36 16,34 18,34 Z"
          fill="url(#folderBackGrad)"
          stroke="#0284c7"
          strokeWidth="1.2"
        />

        {/* Contract Sheet Peeking Out Inside the Folder (Rises gently) */}
        <g className="anim-float">
          <rect
            x="26"
            y="26"
            width="48"
            height="38"
            rx="3"
            fill="url(#contractGrad)"
            stroke="#ffffff"
            strokeWidth="1"
            strokeOpacity="0.8"
            filter="url(#folderGlow)"
          />
          {/* Subtle lines representing real estate cancelation clauses */}
          <line x1="32" y1="34" x2="52" y2="34" stroke="#0369a1" strokeWidth="1.2" />
          <line x1="32" y1="40" x2="68" y2="40" stroke="#0369a1" strokeWidth="1" />
          <line x1="32" y1="46" x2="60" y2="46" stroke="#0369a1" strokeWidth="1" />
          {/* Gold/Cyan legal stamp */}
          <circle cx="64" cy="52" r="3" fill="#67e8f9" />
        </g>

        {/* Front Folder Flap (Smooth Opening and Closing animation) */}
        <g className="anim-folder-tab" style={{ transformOrigin: '50px 80px' }}>
          <path
            d="M 14,48 L 44,48 L 52,54 L 86,54 L 82,80 L 14,80 Z"
            fill="#0284c7"
            fillOpacity="0.6"
            stroke="#38bdf8"
            strokeWidth="1.6"
            filter="url(#folderGlow)"
          />

          {/* Folder clasp / security indicator */}
          <rect x="44" y="58" width="12" height="6" rx="2" fill="#67e8f9" stroke="#ffffff" strokeWidth="0.8" />
          <circle cx="50" cy="61" r="1.5" fill="#082f49" />
        </g>

        {/* Outer ambient holographic file nodes */}
        <circle cx="20" cy="30" r="1.5" fill="#67e8f9" opacity="0.7" />
        <circle cx="82" cy="38" r="2" fill="#38bdf8" opacity="0.6" />
      </svg>
    </div>
  );
};
