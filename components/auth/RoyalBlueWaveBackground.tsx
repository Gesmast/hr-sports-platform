'use client';

import React from 'react';

export function RoyalBlueWaveBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none select-none overflow-hidden z-0 bg-[#FAFAFC]">
      {/* Soft atmospheric radial gradient at top-right for subtle depth */}
      <div 
        className="absolute -top-32 -right-32 w-[600px] h-[600px] rounded-full blur-[140px] opacity-40 pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(37,99,235,0.18) 0%, rgba(6,182,212,0.08) 60%, transparent 100%)',
        }}
      />

      {/* Layer 1: Secondary Ambient Glow Wave (Depth) */}
      <svg
        className="absolute bottom-0 left-0 w-full h-[55vh] min-h-[380px] max-h-[700px] object-cover"
        viewBox="0 0 1440 600"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="bgWaveSecondary" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.45" />
            <stop offset="40%" stopColor="#2563EB" stopOpacity="0.4" />
            <stop offset="75%" stopColor="#0284C7" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <path
          d="M0 360 C 260 440, 520 280, 840 380 C 1140 480, 1320 280, 1440 240 L 1440 600 L 0 600 Z"
          fill="url(#bgWaveSecondary)"
        />
      </svg>

      {/* Layer 2: Primary Fluid Vibrant Wave (ClickUp Curve Architecture) */}
      <svg
        className="absolute bottom-0 left-0 w-full h-[52vh] min-h-[360px] max-h-[660px] object-cover drop-shadow-[0_-12px_32px_rgba(37,99,235,0.12)]"
        viewBox="0 0 1440 600"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="bgWavePrimary" x1="0%" y1="30%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#1E40AF" />
            <stop offset="30%" stopColor="#2563EB" />
            <stop offset="70%" stopColor="#0284C7" />
            <stop offset="95%" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id="waveHighlight" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.6" />
            <stop offset="50%" stopColor="#93C5FD" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#67E8F9" stopOpacity="0.7" />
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
