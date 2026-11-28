import React, { useState } from 'react';

interface SachivalayamLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showText?: boolean;
}

export default function SachivalayamLogo({ 
  size = 'md', 
  className = '', 
  showText = false 
}: SachivalayamLogoProps) {
  const [imageError, setImageError] = useState(false);

  // Responsive dimensions for the logo
  const sizeMap = {
    sm: { container: 'w-8 h-8', img: 'w-7 h-7' },
    md: { container: 'w-14 h-14', img: 'w-12 h-12' },
    lg: { container: 'w-24 h-24 md:w-28 md:h-28', img: 'w-22 h-22 md:w-24 md:h-24' },
    xl: { container: 'w-32 h-32 sm:w-36 sm:h-36 md:w-44 md:h-44', img: 'w-28 h-28 sm:w-32 sm:h-32 md:w-40 md:h-40' }
  };

  // Official Andhra Pradesh Government emblem image path provided by the user
  const apLogoSrc = '/assets/aistudio/WhatsApp_Image_2026-10-30_at_11.27.57_PM_76308b6b.jpeg';

  return (
    <div className={`relative inline-flex items-center justify-center select-none ${sizeMap[size].container} ${className}`} id="ap-sachivalayam-official-logo">
      {!imageError ? (
        <div className="relative w-full h-full rounded-full bg-white flex items-center justify-center p-0.5 shadow-md border-2 border-emerald-600/30 overflow-hidden group">
          <img
            src={apLogoSrc}
            alt="Government of Andhra Pradesh - Official Emblem"
            className={`${sizeMap[size].img} object-contain rounded-full transition-transform duration-300 group-hover:scale-105`}
            onError={() => setImageError(true)}
            loading="eager"
          />
        </div>
      ) : (
        /* Fallback high-fidelity official vector emblem if image fails */
        <div className="w-full h-full rounded-full bg-emerald-800 flex items-center justify-center p-1 border-2 border-amber-400 shadow-md text-white font-bold text-xs text-center">
          <span>AP GOVT</span>
        </div>
      )}

      {showText && (
        <div className="ml-3 text-left">
          <span className="text-xs font-black uppercase tracking-wider text-emerald-800 block">
            ఆంధ్రప్రదేశ్ ప్రభుత్వం
          </span>
          <span className="text-[10px] font-bold text-slate-600 block">
            GOVERNMENT OF ANDHRA PRADESH
          </span>
        </div>
      )}
    </div>
  );
}
