import React from 'react';

/** Custom SVG BE house monogram logo shared across header, invoice, and loader. */
export default function BalajiLogo({ size = 'md', shape = 'rounded', className = '' }) {
  const dimensions = size === 'lg' ? 'w-14 h-14' : size === 'xl' ? 'w-[72px] h-[72px]' : 'w-12 h-12';
  const radius = shape === 'circle' ? 'rounded-full p-2.5' : 'rounded-2xl p-1.5';

  return (
    <div
      className={`${dimensions} flex-shrink-0 bg-red-50 ${radius} border border-red-100 flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform ${className}`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M16 52 L50 20 L84 52"
          stroke="#dc2626"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M68 28 L68 18 L77 18 L77 36"
          stroke="#dc2626"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M26 48 L26 84 L74 84 L74 48"
          stroke="#dc2626"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="14" y1="92" x2="86" y2="92" stroke="#dc2626" strokeWidth="6" strokeLinecap="round" />
        <text
          x="50%"
          y="74%"
          textAnchor="middle"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontWeight="900"
          fontSize="32"
          fill="#dc2626"
          letterSpacing="-1"
        >
          BE
        </text>
      </svg>
    </div>
  );
}
