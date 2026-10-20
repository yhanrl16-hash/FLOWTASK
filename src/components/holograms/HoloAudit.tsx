import React from 'react';

interface IconProps {
  className?: string;
  isHovered?: boolean;
}

export const HoloAudit: React.FC<IconProps> = ({ className = '', isHovered = false }) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="audGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id="audGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0c4a6e" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0.9" />
          </linearGradient>
        </defs>

        {/* Audit Clipboard Tablet */}
        <rect
          x="20"
          y="20"
          width="60"
          height="66"
          rx="5"
          fill="url(#audGrad)"
          stroke="#38bdf8"
          strokeWidth="1.6"
          filter="url(#audGlow)"
        />

        {/* Clipboard Top Clip */}
        <rect x="36" y="15" width="28" height="8" rx="2.5" fill="#0284c7" stroke="#67e8f9" strokeWidth="1" />
        <circle cx="50" cy="19" r="2" fill="#ffffff" />

        {/* Checklist Item 1 (Conformidade Lei do Distrato) */}
        <g>
          {/* Checkbox square 1 */}
          <rect x="28" y="32" width="10" height="10" rx="2" fill="#082f49" stroke="#67e8f9" strokeWidth="1.2" />
          {/* Checkmark 1 (Progressive animation) */}
          <path
            d="M 30,37 L 33,40 L 37,34"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#audGlow)"
            style={{
              animation: 'holo-check-sequence 3s ease-in-out infinite'
            }}
          />
          {/* Item Text Bar 1 */}
          <line x1="44" y1="37" x2="70" y2="37" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.8" />
        </g>

        {/* Checklist Item 2 (Retenção & Restituição de Valores) */}
        <g>
          {/* Checkbox square 2 */}
          <rect x="28" y="48" width="10" height="10" rx="2" fill="#082f49" stroke="#67e8f9" strokeWidth="1.2" />
          {/* Checkmark 2 (Delayed progressive appearance) */}
          <path
            d="M 30,53 L 33,56 L 37,50"
            fill="none"
            stroke="#67e8f9"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#audGlow)"
            style={{
              animation: 'holo-check-sequence 3s ease-in-out 0.6s infinite'
            }}
          />
          {/* Item Text Bar 2 */}
          <line x1="44" y1="53" x2="66" y2="53" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.8" />
        </g>

        {/* Checklist Item 3 (Homologação & Assinatura Digital) */}
        <g>
          {/* Checkbox square 3 */}
          <rect x="28" y="64" width="10" height="10" rx="2" fill="#082f49" stroke="#67e8f9" strokeWidth="1.2" />
          {/* Checkmark 3 (Delayed progressive appearance) */}
          <path
            d="M 30,69 L 33,72 L 37,66"
            fill="none"
            stroke="#67e8f9"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#audGlow)"
            style={{
              animation: 'holo-check-sequence 3s ease-in-out 1.2s infinite'
            }}
          />
          {/* Item Text Bar 3 */}
          <line x1="44" y1="69" x2="62" y2="69" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.8" />
        </g>

        {/* 100% Audit Compliance Holographic Badge */}
        <circle cx="71" cy="74" r="5" fill="#0284c7" stroke="#67e8f9" strokeWidth="1.2" filter="url(#audGlow)" />
        <circle cx="71" cy="74" r="2" fill="#ffffff" />
      </svg>
    </div>
  );
};
