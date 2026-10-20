import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloClients: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="clientGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id="clientGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.5" />
          </linearGradient>
        </defs>

        {/* Dynamic Connection Beams with Traveling Data Packets */}
        <g stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.6">
          <line x1="50" y1="42" x2="25" y2="58" strokeDasharray="3 3" />
          <line x1="50" y1="42" x2="75" y2="58" strokeDasharray="3 3" />
          <line x1="25" y1="58" x2="75" y2="58" strokeDasharray="2 4" strokeOpacity="0.3" />
        </g>

        {/* Traveling energy pulses between nodes */}
        <circle cx="37" cy="50" r="2" fill="#ffffff" filter="url(#clientGlow)" className="anim-pulse-glow" />
        <circle cx="63" cy="50" r="2" fill="#67e8f9" filter="url(#clientGlow)" className="anim-pulse-glow" />

        {/* Central Stakeholder / Lawyer / Lead Executive Node */}
        <g filter="url(#clientGlow)">
          {/* Head */}
          <circle cx="50" cy="30" r="9" fill="url(#clientGrad)" stroke="#38bdf8" strokeWidth="1.5" />
          {/* Subtle eyes/tech line */}
          <line x1="47" y1="29" x2="53" y2="29" stroke="#ffffff" strokeWidth="1" strokeOpacity="0.7" />
          {/* Torso */}
          <path
            d="M 36,54 C 36,44 42,42 50,42 C 58,42 64,44 64,54"
            fill="none"
            stroke="#67e8f9"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>

        {/* Left Client Node (Distratante / Comprador) */}
        <g opacity="0.85">
          <circle cx="25" cy="50" r="6.5" fill="#082f49" stroke="#38bdf8" strokeWidth="1.2" />
          <path
            d="M 15,68 C 15,61 19,59 25,59 C 31,59 35,61 35,68"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>

        {/* Right Client Node (Incorporadora / Administrador) */}
        <g opacity="0.85">
          <circle cx="75" cy="50" r="6.5" fill="#082f49" stroke="#38bdf8" strokeWidth="1.2" />
          <path
            d="M 65,68 C 65,61 69,59 75,59 C 81,59 85,61 85,68"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>

        {/* Pulsing connection radar ring around central user */}
        <circle
          cx="50"
          cy="30"
          r="15"
          fill="none"
          stroke="#67e8f9"
          strokeWidth="0.8"
          strokeDasharray="2 4"
          className="anim-pulse-glow"
          opacity="0.6"
        />

        {/* Base data network baseline */}
        <path d="M 20,78 L 80,78" stroke="#0ea5e9" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.5" />
        <circle cx="50" cy="78" r="2" fill="#38bdf8" />
      </svg>
    </div>
  );
};
