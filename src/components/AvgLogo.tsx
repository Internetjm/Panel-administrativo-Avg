import React from 'react';

interface AvgLogoProps {
  className?: string;
  size?: number;
}

export const AvgLogo: React.FC<AvgLogoProps> = ({ className = 'w-8 h-8', size }) => {
  return (
    <svg
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={size ? { width: size, height: size } : undefined}
    >
      <defs>
        {/* Metallic silver chrome gradient for outer ring */}
        <linearGradient id="silverRingGrad" x1="120" y1="50" x2="390" y2="460" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="25%" stopColor="#E2E8F0" />
          <stop offset="50%" stopColor="#CBD5E1" />
          <stop offset="75%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#F8FAFC" />
        </linearGradient>

        <linearGradient id="silverBevelLeft" x1="60" y1="120" x2="240" y2="480" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="40%" stopColor="#E2E8F0" stopOpacity="0.8" />
          <stop offset="70%" stopColor="#94A3B8" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#64748B" stopOpacity="0.9" />
        </linearGradient>

        <linearGradient id="silverBevelRight" x1="450" y1="120" x2="270" y2="480" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="40%" stopColor="#E2E8F0" stopOpacity="0.8" />
          <stop offset="70%" stopColor="#94A3B8" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#64748B" stopOpacity="0.9" />
        </linearGradient>

        {/* Vibrant Cyan-Blue 3D Gradients */}
        <linearGradient id="cyanWingLeft" x1="20" y1="30" x2="256" y2="500" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="30%" stopColor="#0EA5E9" />
          <stop offset="70%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>

        <linearGradient id="cyanWingRight" x1="492" y1="30" x2="256" y2="500" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="30%" stopColor="#38BDF8" />
          <stop offset="70%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>

        <linearGradient id="cyanFacetLight" x1="100" y1="50" x2="256" y2="250" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="50%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>

        <linearGradient id="cyanFacetDark" x1="400" y1="50" x2="256" y2="250" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#075985" />
        </linearGradient>

        <linearGradient id="centralChevronGrad" x1="256" y1="110" x2="256" y2="500" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="25%" stopColor="#38BDF8" />
          <stop offset="65%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0C4A6E" />
        </linearGradient>

        <filter id="logoGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="12" floodColor="#0284C7" floodOpacity="0.4" />
        </filter>

        <filter id="chromeGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#FFFFFF" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* 1. Outer Chrome Metallic Ring */}
      <circle
        cx="256"
        cy="235"
        r="205"
        stroke="url(#silverRingGrad)"
        strokeWidth="28"
        strokeLinecap="round"
        strokeDasharray="420 180"
        strokeDashoffset="110"
        filter="url(#chromeGlow)"
        opacity="0.9"
      />

      {/* 2. Outer Chrome Framing Claws (Left & Right) */}
      {/* Left Metallic Claw */}
      <path
        d="M 50 145 C 22 220 28 320 115 410 C 160 455 210 485 242 498 C 215 450 120 380 92 290 C 72 225 80 165 110 125 Z"
        fill="url(#silverBevelLeft)"
        opacity="0.85"
      />
      {/* Right Metallic Claw */}
      <path
        d="M 462 145 C 490 220 484 320 397 410 C 352 455 302 485 270 498 C 297 450 392 380 420 290 C 440 225 432 165 402 125 Z"
        fill="url(#silverBevelRight)"
        opacity="0.85"
      />

      {/* 3. Top Chrome Connector Arch */}
      <path
        d="M 175 75 C 215 50 297 50 337 75 C 310 95 202 95 175 75 Z"
        fill="url(#silverRingGrad)"
        opacity="0.9"
      />

      {/* 4. MAIN EMBLEM - Electric Cyan Winged Shield / V */}
      {/* Outer Wing Shading / Silhouette */}
      <g filter="url(#logoGlow)">
        {/* Left Wing & Outer Blade */}
        <path
          d="M 12 24 
             C 45 80 75 140 135 162
             C 175 175 220 130 256 112
             C 256 112 188 238 140 234
             C 85 228 35 150 12 24 Z"
          fill="url(#cyanFacetLight)"
        />

        {/* Right Wing & Outer Blade */}
        <path
          d="M 500 24 
             C 467 80 437 140 377 162
             C 337 175 292 130 256 112
             C 256 112 324 238 372 234
             C 427 228 477 150 500 24 Z"
          fill="url(#cyanFacetDark)"
        />

        {/* Left Lower Shield Horn & Dagger Blade */}
        <path
          d="M 12 24
             C 35 120 75 240 160 350
             L 256 502
             L 256 360
             C 180 290 120 190 70 95
             Z"
          fill="url(#cyanWingLeft)"
        />

        {/* Right Lower Shield Horn & Dagger Blade */}
        <path
          d="M 500 24
             C 477 120 437 240 352 350
             L 256 502
             L 256 360
             C 332 290 392 190 442 95
             Z"
          fill="url(#cyanWingRight)"
        />

        {/* Central Wing Bridge / Chevron */}
        <path
          d="M 140 234
             C 195 240 235 175 256 112
             C 277 175 317 240 372 234
             C 320 280 275 300 256 380
             C 237 300 192 280 140 234 Z"
          fill="url(#centralChevronGrad)"
        />

        {/* Central Ridge Highlight (3D Specular Crease) */}
        <path
          d="M 256 112 L 256 502"
          stroke="#BAE6FD"
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity="0.8"
        />

        {/* Top Horn Wing Highlights */}
        <path
          d="M 12 24 C 60 70 120 120 256 112"
          stroke="#E0F2FE"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.9"
        />
        <path
          d="M 500 24 C 452 70 392 120 256 112"
          stroke="#E0F2FE"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.9"
        />

        {/* Subtle Inner Bevel Glow */}
        <polygon
          points="256,112 180,180 256,230 332,180"
          fill="#38BDF8"
          opacity="0.3"
        />
      </g>
    </svg>
  );
};

export default AvgLogo;
