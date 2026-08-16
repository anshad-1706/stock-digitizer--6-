import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
}

export function StockDigitizerLogo({ className = "w-10 h-10", size = 40 }: LogoProps) {
  return (
    <svg 
      className={className} 
      viewBox="0 0 200 200" 
      width={size} 
      height={size} 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* 3D Isometric Cube with hollow top opening and pixelating effect */}
      
      {/* Left Face - Solid Vibrant Gold/Yellow */}
      <path 
        d="M30 75 L100 110 L100 180 L30 145 Z" 
        fill="#D4AF37"
        stroke="#2C2C2C"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      
      {/* Right Face - Premium Dark Charcoal/Gray */}
      <path 
        d="M100 110 L170 75 L170 145 L100 180 Z" 
        fill="#3A3A3A"
        stroke="#2C2C2C"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      
      {/* Top Face - Rim and inner white opening (Hollow/Isometric Box Look) */}
      {/* Outer Border of Top face */}
      <path 
        d="M30 75 L100 40 L170 75 L100 110 Z" 
        fill="#2C2C2C"
        stroke="#2C2C2C"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      
      {/* Inner opening (light grey insert for the hollow box look) */}
      <path 
        d="M48 75 L100 49 L152 75 L100 101 Z" 
        fill="#FAFAFA"
        stroke="#3A3A3A"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Disintegrating / Pixelating digital cubes breaking away on the top right */}
      {/* Pixel 1: Floating Yellow Square */}
      <rect x="175" y="45" width="16" height="16" fill="#D4AF37" rx="3" />
      
      {/* Pixel 2: Smaller Floating Yellow Square further out */}
      <rect x="150" y="25" width="12" height="12" fill="#FFE088" rx="2" />
      
      {/* Pixel 3: Extra floating small square */}
      <rect x="130" y="30" width="10" height="10" fill="#D4AF37" rx="2" opacity="0.8" />
      
      {/* Pixel 4: Charcoal Pixel close to block */}
      <rect x="152" y="55" width="14" height="14" fill="#2C2C2C" rx="3" />
      
      {/* Pixel 5: Small black pixel adjacent to edge */}
      <rect x="135" y="65" width="12" height="12" fill="#1C1C1C" rx="2" />
      
      {/* Pixel 6: Tiny floating grey pixel */}
      <rect x="120" y="58" width="8" height="8" fill="#4B5563" rx="1.5" />
    </svg>
  );
}
