import React, {useId,useState,useEffect,useRef} from 'react';
import {globeTintMatrix,isOriginalGlobeRGB,ORIGINAL_GLOBE_RGB,type GlobeRGB} from '../../utils/globeTint';

declare const __FLOWTASK_GLOBE_V2_READY__:boolean;
const globeV2Ready=typeof __FLOWTASK_GLOBE_V2_READY__!=='undefined'&&__FLOWTASK_GLOBE_V2_READY__;

interface HoloGlobeProps {
  size?: number;
  className?: string;
  isHovered?: boolean;
  /** Usar somente o globo SVG (animado e transparente) em janelas menores. */
  svgOnly?: boolean;
  rgb?:GlobeRGB;
}

export const HoloGlobe: React.FC<HoloGlobeProps> = ({ size = 260, className = '', isHovered = false, svgOnly = false, rgb=ORIGINAL_GLOBE_RGB }) => {
  // The original SVG is a real fallback while the optimized video loads or if media fails.
  const [videoReady, setVideoReady] = useState(false);
  const [mediaVariant,setMediaVariant]=useState<'original'|'v2-webm'|'v2-mp4'>('original');
  const [videoUnavailable, setVideoUnavailable] = useState(false);
  const videoRef=useRef<HTMLVideoElement>(null);
  // Native decoding and loop. Do not reload or seek when the UI re-renders.
  useEffect(()=>{
    const video=videoRef.current;
    if(svgOnly||videoUnavailable||!video)return;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPlayback=()=>{
      if(document.hidden||motion.matches){video.pause();return;}
      if(video.paused)void video.play().catch(()=>{/* Browser may block autoplay; retain the decoded frame/SVG. */});
    };
    document.addEventListener('visibilitychange',syncPlayback);
    motion.addEventListener('change',syncPlayback);
    syncPlayback();
    return()=>{document.removeEventListener('visibilitychange',syncPlayback);motion.removeEventListener('change',syncPlayback);video.pause();};
  },[svgOnly,videoUnavailable]);
  // Cada janela contém um SVG próprio: IDs repetidos fazem gradientes e filtros
  // de uma janela interferirem no globo de outras.
  const globeId=useId().replace(/:/g,'');
  const tintId=globeId+'-rgb-tint';
  const customTint=!isOriginalGlobeRGB(rgb);
  return (
    <div 
      className={`ft-hologram-instance relative flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size, maxWidth: '100%', maxHeight: '100%',filter:customTint?'url(#'+tintId+')':undefined }}
      aria-label="Globo holográfico com rede neural em rotação contínua"
    >
      {!svgOnly && !videoUnavailable && <video
        ref={videoRef}
        aria-hidden="true"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        data-globe-media={mediaVariant}
        onLoadedData={() => {const src=videoRef.current?.currentSrc||'';setMediaVariant(src.endsWith('/flowtask-globo-v2-loop.webm')?'v2-webm':src.endsWith('/flowtask-globo-v2-loop.mp4')?'v2-mp4':'original');setVideoReady(true);}}
        onCanPlay={() => {const video=videoRef.current;if(video&&(document.hidden||window.matchMedia('(prefers-reduced-motion: reduce)').matches))video.pause();}}
        onError={() => {setVideoUnavailable(true);setVideoReady(false);}}
        className="absolute inset-0 h-full w-full object-contain"
        style={{opacity: videoReady ? 1 : 0, transition: "opacity 250ms ease", pointerEvents: "none", filter: "grayscale(1) sepia(1) saturate(3) hue-rotate(75deg)"}}
      >
        {globeV2Ready&&<source src="/media/flowtask-globo-v2-loop.webm" type="video/webm" />}
        {globeV2Ready&&<source src="/media/flowtask-globo-v2-loop.mp4" type="video/mp4" />}
        <source src="/media/flowtask-globo-rede-neural-loop.webm" type="video/webm" />
        <source src="/media/flowtask-globo-rede-neural-loop.mp4" type="video/mp4" />
      </video>}
      <div className={`absolute inset-0 ${videoReady && !svgOnly ? "invisible" : "visible"}`} aria-hidden="true">
      <svg
        viewBox="0 0 300 300"
        className="w-full h-full overflow-visible"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id={tintId} colorInterpolationFilters="sRGB" x="-25%" y="-25%" width="150%" height="150%"><feColorMatrix type="matrix" values={globeTintMatrix(rgb)}/></filter>
          {/* Radial green atmospheric glow */}
          <radialGradient id={`${globeId}-globeAtmosphere`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.32" />
            <stop offset="65%" stopColor="#059669" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#047857" stopOpacity="0" />
          </radialGradient>

          {/* Core sphere gradient */}
          <radialGradient id={`${globeId}-globeCore`} cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#86efac" stopOpacity="0.25" />
            <stop offset="45%" stopColor="#047857" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#071f16" stopOpacity="0.7" />
          </radialGradient>

          {/* Ring stroke gradient */}
          <linearGradient id={`${globeId}-ringGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a7f3d0" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#22c55e" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#16a34a" stopOpacity="0.85" />
          </linearGradient>

          {/* Intense holographic blur */}
          <filter id={`${globeId}-holoGlow`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Soft outer glow */}
          <filter id={`${globeId}-softGlow`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Outer ambient glow circle */}
        <circle cx="150" cy="150" r="110" fill={`url(#${globeId}-globeAtmosphere)`} />

        {/* 1. Outermost Orbital Segmented Ring (Slow Counter-Clockwise Rotation) */}
        <g className="anim-spin-reverse-slow" style={{ transformOrigin: '150px 150px' }}>
          <circle
            cx="150"
            cy="150"
            r="138"
            fill="none"
            stroke="#34d399"
            strokeWidth="1.2"
            strokeDasharray="6 14 1 8 20 6"
            strokeOpacity="0.45"
          />
          <circle
            cx="150"
            cy="150"
            r="144"
            fill="none"
            stroke="#16a34a"
            strokeWidth="0.8"
            strokeDasharray="2 12"
            strokeOpacity="0.3"
          />
          {/* Orbital Satellite Node */}
          <circle cx="150" cy="6" r="3.5" fill="#a7f3d0" filter={`url(#${globeId}-holoGlow)`} />
          <circle cx="150" cy="6" r="1.5" fill="#ffffff" />
        </g>

        {/* 2. Middle Tilted Orbital Ring (Clockwise Rotation) */}
        <g 
          style={{ transformOrigin: '150px 150px' }}
          className="anim-spin-slow"
        >
          <ellipse
            cx="150"
            cy="150"
            rx="130"
            ry="48"
            fill="none"
            stroke={`url(#${globeId}-ringGrad)`}
            strokeWidth="1.8"
            strokeDasharray="18 6 4 6"
            transform="rotate(-25 150 150)"
            filter={`url(#${globeId}-holoGlow)`}
          />
          {/* Orbiting data marker */}
          <g transform="rotate(-25 150 150)">
            <circle cx="280" cy="150" r="4" fill="#34d399" filter={`url(#${globeId}-holoGlow)`} />
            <circle cx="280" cy="150" r="2" fill="#ffffff" />
            <line x1="280" y1="144" x2="280" y2="132" stroke="#a7f3d0" strokeWidth="1" strokeOpacity="0.7" />
            <circle cx="280" cy="132" r="1.5" fill="#a7f3d0" />
          </g>
        </g>

        {/* 3. Secondary Tilted Orbital Ring (Counter Tilted) */}
        <g style={{ transformOrigin: '150px 150px' }}>
          <ellipse
            cx="150"
            cy="150"
            rx="120"
            ry="42"
            fill="none"
            stroke="#10b981"
            strokeWidth="1"
            strokeDasharray="4 8"
            strokeOpacity="0.4"
            transform="rotate(40 150 150)"
          />
        </g>

        {/* Globe Base Sphere */}
        <circle cx="150" cy="150" r="88" fill={`url(#${globeId}-globeCore)`} stroke="#34d399" strokeWidth="1.5" strokeOpacity="0.7" />

        {/* 4. Globe Meridians & Parallels (Continuous 360° Rotation) */}
        <g className="anim-spin-slow" style={{ transformOrigin: '150px 150px' }}>
          {/* Latitude Lines */}
          <ellipse cx="150" cy="150" rx="88" ry="12" fill="none" stroke="#34d399" strokeWidth="0.8" strokeOpacity="0.5" />
          <ellipse cx="150" cy="115" rx="80" ry="10" fill="none" stroke="#34d399" strokeWidth="0.7" strokeOpacity="0.4" />
          <ellipse cx="150" cy="185" rx="80" ry="10" fill="none" stroke="#34d399" strokeWidth="0.7" strokeOpacity="0.4" />
          <ellipse cx="150" cy="85" rx="60" ry="8" fill="none" stroke="#34d399" strokeWidth="0.6" strokeOpacity="0.3" />
          <ellipse cx="150" cy="215" rx="60" ry="8" fill="none" stroke="#34d399" strokeWidth="0.6" strokeOpacity="0.3" />

          {/* Longitude Lines */}
          <ellipse cx="150" cy="150" rx="14" ry="88" fill="none" stroke="#34d399" strokeWidth="0.8" strokeOpacity="0.5" />
          <ellipse cx="150" cy="150" rx="42" ry="88" fill="none" stroke="#34d399" strokeWidth="0.8" strokeOpacity="0.45" />
          <ellipse cx="150" cy="150" rx="68" ry="88" fill="none" stroke="#34d399" strokeWidth="0.8" strokeOpacity="0.4" />
          <line x1="150" y1="62" x2="150" y2="238" stroke="#34d399" strokeWidth="1" strokeOpacity="0.6" />
          <line x1="62" y1="150" x2="238" y2="150" stroke="#34d399" strokeWidth="1" strokeOpacity="0.6" />

          {/* Stylized Continents & Legal Jurisdiction Landmass Outlines */}
          <path
            d="M 125,110 Q 140,105 160,112 T 180,125 T 195,145 T 185,170 T 165,185 T 150,205 T 140,180 T 120,160 T 125,110 Z"
            fill="none"
            stroke="#a7f3d0"
            strokeWidth="1.2"
            strokeOpacity="0.6"
            strokeDasharray="3 2"
          />
          <path
            d="M 95,120 Q 108,125 112,140 T 100,165 T 90,150 T 95,120 Z"
            fill="none"
            stroke="#34d399"
            strokeWidth="1"
            strokeOpacity="0.5"
          />

          {/* Glowing Network Nodes & Geodesic Connection Lines */}
          <g>
            {/* Connecting lines between jurisdictional hubs */}
            <line x1="125" y1="110" x2="160" y2="112" stroke="#a7f3d0" strokeWidth="1.2" strokeOpacity="0.8" strokeDasharray="3 3" />
            <line x1="160" y1="112" x2="185" y2="170" stroke="#a7f3d0" strokeWidth="1" strokeOpacity="0.7" />
            <line x1="185" y1="170" x2="140" y2="180" stroke="#34d399" strokeWidth="1" strokeOpacity="0.75" />
            <line x1="140" y1="180" x2="112" y2="140" stroke="#a7f3d0" strokeWidth="1.2" strokeOpacity="0.8" strokeDasharray="4 2" />
            <line x1="112" y1="140" x2="125" y2="110" stroke="#34d399" strokeWidth="1" strokeOpacity="0.7" />

            {/* Pulsing luminous points on the globe surface */}
            <circle cx="125" cy="110" r="3" fill="#ffffff" filter={`url(#${globeId}-holoGlow)`} className="anim-pulse-glow" />
            <circle cx="160" cy="112" r="3.5" fill="#a7f3d0" filter={`url(#${globeId}-holoGlow)`} />
            <circle cx="185" cy="170" r="2.8" fill="#34d399" filter={`url(#${globeId}-holoGlow)`} className="anim-pulse-glow" />
            <circle cx="140" cy="180" r="3.2" fill="#ffffff" filter={`url(#${globeId}-holoGlow)`} />
            <circle cx="112" cy="140" r="3" fill="#a7f3d0" filter={`url(#${globeId}-holoGlow)`} className="anim-pulse-glow" />
          </g>
        </g>

        {/* 5. Holographic Target Reticle / HUD Brackets */}
        <g stroke="#34d399" strokeWidth="1.2" strokeOpacity="0.6" fill="none">
          {/* Top-left bracket */}
          <path d="M 40,70 L 40,40 L 70,40" />
          {/* Top-right bracket */}
          <path d="M 230,40 L 260,40 L 260,70" />
          {/* Bottom-left bracket */}
          <path d="M 40,230 L 40,260 L 70,260" />
          {/* Bottom-right bracket */}
          <path d="M 230,260 L 260,260 L 260,230" />
        </g>

        {/* Ambient floating data particles */}
        <circle cx="70" cy="120" r="1.5" fill="#a7f3d0" opacity="0.6" className="anim-float" />
        <circle cx="235" cy="130" r="2" fill="#34d399" opacity="0.7" className="anim-float-delayed" />
        <circle cx="150" cy="35" r="1.5" fill="#ffffff" opacity="0.8" />
        <circle cx="165" cy="270" r="1.8" fill="#16a34a" opacity="0.7" />

        {/* Central Core Glow on hover */}
        {isHovered && (
          <circle
            cx="150"
            cy="150"
            r="88"
            fill="none"
            stroke="#a7f3d0"
            strokeWidth="3"
            filter={`url(#${globeId}-holoGlow)`}
            className="animate-pulse"
          />
        )}
      </svg>
      </div>
    </div>
  );
};
