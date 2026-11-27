'use client';

import React from 'react';
import {
  Braces,
  Code2,
  Cpu,
  Database,
  Globe,
  LineChart,
  Network,
  ShieldCheck,
} from 'lucide-react';
import type { Course, CoursePosterConfig } from '@/types/learn';

interface CoursePosterProps {
  course: Pick<Course, 'title' | 'category' | 'level' | 'poster'>;
}

function getPosterIcon(motif: CoursePosterConfig['motif']) {
  switch (motif) {
    case 'dsa':
      return Network;
    case 'cpp':
      return Cpu;
    case 'sql':
      return Database;
    case 'python':
      return Braces;
    case 'ml':
      return LineChart;
    case 'data':
      return LineChart;
    case 'web':
      return Globe;
    case 'security':
      return ShieldCheck;
    default:
      return Code2;
  }
}

const MotifArtwork: React.FC<{
  motif: CoursePosterConfig['motif'];
  accent: string;
  secondary: string;
}> = ({ motif, accent, secondary }) => {
  switch (motif) {
    case 'dsa':
      // Balanced binary search tree + edge connections
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 180 120"
          className="absolute right-0 bottom-0 w-[165px] h-[112px] opacity-30 pointer-events-none"
        >
          <g stroke={accent} strokeWidth="1.4" fill="none">
            <line x1="112" y1="26" x2="78" y2="58" />
            <line x1="112" y1="26" x2="146" y2="58" />
            <line x1="78" y1="58" x2="58" y2="92" />
            <line x1="78" y1="58" x2="98" y2="92" />
            <line x1="146" y1="58" x2="162" y2="92" stroke={secondary} />
          </g>
          {[
            [112, 26],
            [78, 58],
            [146, 58],
            [58, 92],
            [98, 92],
            [162, 92],
          ].map(([cx, cy], idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={idx === 0 ? 8 : 6.5}
              fill="#0B0E14"
              stroke={idx % 2 === 0 ? accent : secondary}
              strokeWidth="1.6"
            />
          ))}
        </svg>
      );

    case 'python':
      // Generator / comprehension pipeline blocks
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 180 120"
          className="absolute right-0 bottom-0 w-[165px] h-[112px] opacity-30 pointer-events-none"
        >
          <g stroke={accent} strokeWidth="1.4" fill="none">
            <rect x="64" y="20" width="44" height="20" rx="5" />
            <rect x="92" y="50" width="52" height="20" rx="5" stroke={secondary} />
            <rect x="116" y="80" width="46" height="20" rx="5" />
            <path d="M86 40 V50 M118 70 V80" strokeDasharray="3 2" />
            <circle cx="86" cy="50" r="2.5" fill={accent} />
            <circle cx="118" cy="80" r="2.5" fill={secondary} />
          </g>
        </svg>
      );

    case 'ml':
      // Convex gradient descent contour + tangent arrow + neural nodes
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 180 120"
          className="absolute right-0 bottom-0 w-[170px] h-[115px] opacity-35 pointer-events-none"
        >
          <path
            d="M46 28 Q 95 106 168 34"
            fill="none"
            stroke={accent}
            strokeWidth="1.8"
          />
          <path
            d="M60 20 Q 100 84 156 26"
            fill="none"
            stroke={secondary}
            strokeWidth="1.1"
            strokeDasharray="3 3"
          />
          <circle cx="72" cy="58" r="4" fill={accent} />
          <line x1="72" y1="58" x2="96" y2="70" stroke="#FFFFFF" strokeWidth="1.4" />
          <circle cx="96" cy="70" r="3" fill="#FFFFFF" />
        </svg>
      );

    case 'data':
      // Bell curve Gaussian distribution + bar histogram
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 180 120"
          className="absolute right-0 bottom-0 w-[165px] h-[112px] opacity-35 pointer-events-none"
        >
          <g fill={secondary} opacity="0.45">
            <rect x="64" y="76" width="12" height="26" rx="2" />
            <rect x="82" y="56" width="12" height="46" rx="2" />
            <rect x="100" y="34" width="12" height="68" rx="2" fill={accent} />
            <rect x="118" y="48" width="12" height="54" rx="2" />
            <rect x="136" y="70" width="12" height="32" rx="2" />
            <rect x="154" y="84" width="12" height="18" rx="2" />
          </g>
          <path
            d="M58 96 C 80 96, 88 28, 106 28 C 124 28, 134 96, 170 96"
            fill="none"
            stroke={accent}
            strokeWidth="1.8"
          />
        </svg>
      );

    case 'web':
      // Event loop circular ring + task/microtask queue slots
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 180 120"
          className="absolute right-0 bottom-0 w-[165px] h-[112px] opacity-35 pointer-events-none"
        >
          <circle
            cx="126"
            cy="60"
            r="34"
            fill="none"
            stroke={accent}
            strokeWidth="1.6"
            strokeDasharray="16 6"
          />
          <circle
            cx="126"
            cy="60"
            r="22"
            fill="none"
            stroke={secondary}
            strokeWidth="1.2"
            strokeDasharray="6 4"
          />
          <rect x="52" y="34" width="32" height="10" rx="2.5" stroke={accent} fill="none" />
          <rect x="52" y="50" width="32" height="10" rx="2.5" stroke={secondary} fill="none" />
          <rect x="52" y="66" width="32" height="10" rx="2.5" stroke={accent} fill="none" />
        </svg>
      );

    case 'sql':
      // Linked ERD tables (PK -> FK join relationship)
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 180 120"
          className="absolute right-0 bottom-0 w-[168px] h-[112px] opacity-35 pointer-events-none"
        >
          <g stroke={accent} strokeWidth="1.3" fill="#0B0E14">
            <rect x="58" y="26" width="44" height="44" rx="4" />
            <line x1="58" y1="39" x2="102" y2="39" />
            <rect x="122" y="48" width="46" height="48" rx="4" stroke={secondary} />
            <line x1="122" y1="61" x2="168" y2="61" stroke={secondary} />
          </g>
          <path d="M102 52 H112 V72 H122" fill="none" stroke={accent} strokeWidth="1.5" />
          <circle cx="102" cy="52" r="2.5" fill={accent} />
          <circle cx="122" cy="72" r="2.5" fill={secondary} />
        </svg>
      );

    case 'security':
      // Concentric cryptographic shield & verification arcs
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 180 120"
          className="absolute right-0 bottom-0 w-[165px] h-[112px] opacity-35 pointer-events-none"
        >
          <path
            d="M124 20 L156 32 V60 C156 80 140 94 124 102 C108 94 92 80 92 60 V32 Z"
            fill="none"
            stroke={accent}
            strokeWidth="1.7"
          />
          <path
            d="M124 31 L146 40 V58 C146 72 135 83 124 89 C113 83 102 72 102 58 V40 Z"
            fill="none"
            stroke={secondary}
            strokeWidth="1.1"
            strokeDasharray="4 3"
          />
          <polyline
            points="114,60 121,67 135,51"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'cpp':
      // Stack frame -> Heap memory cell ownership pointer arc
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 180 120"
          className="absolute right-0 bottom-0 w-[168px] h-[112px] opacity-35 pointer-events-none"
        >
          <g stroke={accent} strokeWidth="1.3" fill="none">
            <rect x="58" y="34" width="38" height="58" rx="4" />
            <line x1="58" y1="53" x2="96" y2="53" />
            <line x1="58" y1="72" x2="96" y2="72" />
            <rect x="122" y="28" width="44" height="24" rx="4" stroke={secondary} />
            <rect x="122" y="64" width="44" height="24" rx="4" />
          </g>
          <path
            d="M96 62 C 110 62, 108 40, 122 40"
            fill="none"
            stroke={accent}
            strokeWidth="1.6"
          />
          <circle cx="122" cy="40" r="2.5" fill={accent} />
        </svg>
      );
  }
};

export const CoursePoster: React.FC<CoursePosterProps> = ({ course }) => {
  const poster = course.poster ?? {
    gradient: 'from-[#181C24] via-[#212531] to-[#0F1218]',
    accentHex: '#F3912E',
    secondaryHex: '#E07D19',
    badge: course.category.toUpperCase(),
    kicker: course.level.toUpperCase(),
    headline: course.title,
    codeSnippet: '// cortex studio track',
    motif: 'dsa' as const,
  };

  const accent = poster.accentHex || '#F3912E';
  const secondary = poster.secondaryHex || accent;
  const Icon = getPosterIcon(poster.motif);

  return (
    <div
      className={`relative w-full h-full bg-gradient-to-br ${poster.gradient} overflow-hidden select-none flex flex-col justify-between p-4`}
    >
      {/* Top domain accent hairline */}
      <div
        className="absolute top-0 inset-x-0 h-[2.5px] opacity-90"
        style={{
          background: `linear-gradient(90deg, ${accent}, ${secondary} 55%, transparent)`,
        }}
      />

      {/* Ambient dual-tone domain radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(circle at 86% 18%, ${accent}38 0%, transparent 56%), radial-gradient(circle at 14% 92%, ${secondary}24 0%, transparent 52%)`,
        }}
      />

      {/* Crisp geometric grid pattern overlay */}
      <div
        className="absolute inset-0 opacity-[0.16] pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(${accent}55 1px, transparent 1px)`,
          backgroundSize: '18px 18px',
        }}
      />

      {/* Domain-specific schematic SVG artwork */}
      <MotifArtwork motif={poster.motif} accent={accent} secondary={secondary} />

      {/* Top badge + domain-tinted motif icon */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className="px-2 py-0.5 rounded bg-black/50 border font-mono text-[9.5px] tracking-wider text-zinc-100"
          style={{ borderColor: `${accent}45` }}
        >
          {poster.badge}
        </span>
        <span
          className="w-7 h-7 rounded-lg border flex items-center justify-center backdrop-blur-sm"
          style={{
            backgroundColor: `${accent}1E`,
            borderColor: `${accent}55`,
            color: accent,
          }}
        >
          <Icon className="w-3.5 h-3.5" />
        </span>
      </div>

      {/* Main layered typography */}
      <div className="relative z-10 space-y-1 my-auto py-1">
        <div
          className="font-mono text-[9.5px] uppercase tracking-[0.14em] font-semibold"
          style={{ color: accent }}
        >
          {poster.kicker}
        </div>
        <div className="text-[17px] sm:text-[18px] font-extrabold tracking-tight leading-[1.18] text-white line-clamp-2 drop-shadow-sm">
          {poster.headline}
        </div>
      </div>

      {/* Bottom mono code pill */}
      <div
        className="relative z-10 px-2.5 py-1.5 rounded-md bg-black/60 border font-mono text-[10.5px] text-zinc-200 truncate flex items-center gap-2 backdrop-blur-sm"
        style={{ borderColor: `${accent}35` }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: accent }}
        />
        <span className="truncate">{poster.codeSnippet}</span>
      </div>
    </div>
  );
};
