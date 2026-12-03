'use client';

import React from 'react';

export function RoyalBlueWaveBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none select-none overflow-hidden z-0 bg-[#FAFAFC]">
      {/* Soft atmospheric radial gradient at top-right for subtle depth */}
      <div 
        className="absolute -top-32 -right-32 w-[600px] h-[600px] rounded-full blur-[140px] opacity-40 pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(24,24,27,0.12) 0%, rgba(113,113,122,0.06) 60%, transparent 100%)',
        }}
      />

      {/* Layer 1: Secondary Ambient Gray Wave (Depth) */}
      <svg
        className="absolute bottom-0 left-0 w-full h-[55vh] min-h-[380px] max-h-[700px] object-cover"
        viewBox="0 0 1440 600"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="bgWaveSecondary" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#27272A" stopOpacity="0.35" />
            <stop offset="40%" stopColor="#3F3F46" stopOpacity="0.3" />
            <stop offset="75%" stopColor="#52525B" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#71717A" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <path
          d="M0 360 C 260 440, 520 280, 840 380 C 1140 480, 1320 280, 1440 240 L 1440 600 L 0 600 Z"
          fill="url(#bgWaveSecondary)"
        />
      </svg>

      {/* Layer 2: Primary Fluid Black & Charcoal Wave */}
      <svg
        className="absolute bottom-0 left-0 w-full h-[52vh] min-h-[360px] max-h-[660px] object-cover drop-shadow-[0_-12px_32px_rgba(9,9,11,0.12)]"
        viewBox="0 0 1440 600"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="bgWavePrimary" x1="0%" y1="30%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#09090B" />
            <stop offset="35%" stopColor="#18181B" />
            <stop offset="70%" stopColor="#27272A" />
            <stop offset="100%" stopColor="#3F3F46" />
          </linearGradient>
          <linearGradient id="waveHighlight" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#52525B" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#A1A1AA" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#D4D4D8" stopOpacity="0.65" />
          </linearGradient>
        </defs>
        
        {/* Main Fluid Wave Body */}
        <path
          d="M0 420 C 300 370, 500 510, 820 400 C 1100 290, 1310 320, 1440 260 L 1440 600 L 0 600 Z"
          fill="url(#bgWavePrimary)"
        />
        
        {/* Crest Specular Highlight Line */}
        <path
          d="M0 420 C 300 370, 500 510, 820 400 C 1100 290, 1310 320, 1440 260"
          stroke="url(#waveHighlight)"
          strokeWidth="2.5"
          fill="none"
        />
      </svg>
    </div>
  );
}
