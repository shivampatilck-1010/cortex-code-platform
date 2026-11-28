'use client';

import React from 'react';
import type { Course, CoursePosterConfig } from '@/types/learn';

interface CoursePosterProps {
  course: Pick<Course, 'title' | 'category' | 'level' | 'poster'>;
}

export const CoursePoster: React.FC<CoursePosterProps> = ({ course }) => {
  const poster: CoursePosterConfig = course.poster ?? {
    gradient: 'from-[#181C24] via-[#212531] to-[#0F1218]',
    accentHex: '#F97316',
    secondaryHex: '#EA580C',
    badge: course.category.toUpperCase(),
    kicker: course.level.toUpperCase(),
    headline: course.title,
    codeSnippet: 'CortexLearn',
    motif: 'dsa',
  };

  switch (poster.motif) {
    // 1. DSA With Python: Flame Tangerine (#F97316) diagonal slash + dark hex honeycomb + graph nodes
    case 'dsa':
      return (
        <div className="relative w-full h-full bg-[#111318] overflow-hidden select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <defs>
              <linearGradient id="dsa-slash" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FB923C" />
                <stop offset="100%" stopColor="#EA580C" />
              </linearGradient>
              <pattern id="dsa-hex" width="28" height="24" patternUnits="userSpaceOnUse">
                <polygon
                  points="14,1 26,7 26,17 14,23 2,17 2,7"
                  fill="none"
                  stroke="#F97316"
                  strokeWidth="0.7"
                  strokeOpacity="0.22"
                />
              </pattern>
            </defs>
            <rect x="0" y="0" width="320" height="180" fill="url(#dsa-hex)" />
            <polygon points="0,0 245,0 175,180 0,180" fill="url(#dsa-slash)" />
            <g transform="translate(152, 22)">
              <path
                d="M18 0 C9 0 9 7 9 7 L9 14 L22 14 L22 17 L6 17 C6 17 0 17 0 26 C0 35 5 35 5 35 L9 35 L9 28 C9 28 9 23 14 23 L26 23 C26 23 31 23 31 18 L31 7 C31 7 31 0 18 0 Z M13 4 A2 2 0 1 1 13 8 A2 2 0 1 1 13 4 Z"
                fill="#3776AB"
              />
              <path
                d="M17 44 C26 44 26 37 26 37 L26 30 L13 30 L13 27 L29 27 C29 27 35 27 35 18 C35 9 30 9 30 9 L26 9 L26 16 C26 16 26 21 21 21 L9 21 C9 21 4 21 4 26 L4 37 C4 37 4 44 17 44 Z M22 40 A2 2 0 1 1 22 36 A2 2 0 1 1 22 40 Z"
                fill="#FACC15"
              />
            </g>
            <g stroke="#F97316" strokeWidth="1.3" strokeOpacity="0.55" fill="#111318">
              <line x1="255" y1="68" x2="232" y2="108" />
              <line x1="255" y1="68" x2="286" y2="108" />
              <circle cx="255" cy="68" r="6" />
              <circle cx="232" cy="108" r="5" />
              <circle cx="286" cy="108" r="5" />
            </g>
          </svg>

          <div className="relative z-10 h-full flex flex-col justify-between p-4">
            <span className="inline-flex w-fit items-center gap-1 text-[9.5px] font-bold tracking-wider uppercase text-zinc-950/75">
              CortexLearn · DSA Track
            </span>
            <div className="my-auto space-y-1 max-w-[66%]">
              <span className="inline-block px-2.5 py-0.5 bg-white text-[#111318] font-black text-[18px] leading-none tracking-tight rounded-sm shadow-sm">
                DSA
              </span>
              <div className="text-[20px] font-black uppercase leading-[1.04] tracking-tight text-[#111318]">
                WITH PYTHON
              </div>
              <div className="text-[10.5px] font-bold uppercase tracking-wide text-[#111318]/80">
                Trees · Graphs · DP
              </div>
            </div>
            <div className="text-[10px] font-semibold text-zinc-950/75">
              7 IDE Coding Labs · Big-O Mastery
            </div>
          </div>
        </div>
      );

    // 2. Cyber Security Fundamentals: Deep Royal Indigo (#6366F1) vault + silver shield padlock
    case 'security':
      return (
        <div className="relative w-full h-full bg-gradient-to-br from-[#0A0B24] via-[#1B1F54] to-[#0D1030] overflow-hidden select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <g stroke="#818CF8" strokeOpacity="0.22" strokeWidth="1" fill="none">
              <path d="M0 30 H80 L105 55 H190" />
              <path d="M180 150 H260 L290 120 H320" />
              <circle cx="190" cy="55" r="2.5" fill="#818CF8" fillOpacity="0.4" />
            </g>
            <g transform="translate(175, 42)">
              <rect x="6" y="14" width="114" height="74" rx="6" fill="#0F102E" stroke="#6366F1" strokeWidth="2" />
              <rect x="12" y="20" width="102" height="62" rx="3" fill="#1E1B4B" />
              <path d="M-4 90 H130 L122 98 H4 Z" fill="#C7D2FE" />
              <path
                d="M63 22 L92 33 V54 C92 70 78 82 63 88 C48 82 34 70 34 54 V33 Z"
                fill="#4F46E5"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              <rect x="53" y="51" width="20" height="16" rx="2.5" fill="#FFFFFF" />
              <path d="M57 51 V45 A6 6 0 0 1 69 45 V51" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
            </g>
          </svg>

          <div className="relative z-10 h-full flex flex-col justify-between p-4 max-w-[62%]">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-indigo-300/90">
              CortexLearn · OWASP
            </span>
            <div className="my-auto space-y-1">
              <div className="text-[10px] font-extrabold tracking-widest uppercase text-indigo-200">
                FUNDAMENTALS OF
              </div>
              <div className="text-[21px] font-black uppercase leading-[1.03] tracking-tight text-white drop-shadow-sm">
                CYBER
                <br />
                <span className="text-[#A5B4FC]">SECURITY</span>
              </div>
              <div className="inline-block px-2 py-0.5 rounded-sm bg-[#6366F1] text-white text-[9.5px] font-bold">
                Defense, Crypto &amp; SSRF
              </div>
            </div>
            <div className="text-[10px] font-medium text-indigo-200/80">
              Zero-Trust &amp; AppSec Labs
            </div>
          </div>
        </div>
      );

    // 3. Probability & Data Science: Olive-slate matrix + Electric Lime (#84CC16) forward chevron + telemetry chart
    case 'data':
      return (
        <div className="relative w-full h-full bg-[#0E1309] overflow-hidden select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <defs>
              <linearGradient id="ds-chevron" x1="0" y1="0" x2="1" y2="0.8">
                <stop offset="0%" stopColor="#4D7C0F" />
                <stop offset="55%" stopColor="#65A30D" />
                <stop offset="100%" stopColor="#84CC16" />
              </linearGradient>
              <pattern id="ds-dots" width="12" height="12" patternUnits="userSpaceOnUse">
                <circle cx="3" cy="3" r="1.2" fill="#84CC16" fillOpacity="0.3" />
              </pattern>
            </defs>
            <rect x="190" y="0" width="130" height="180" fill="url(#ds-dots)" />
            <polygon points="0,0 165,0 228,90 165,180 0,180" fill="url(#ds-chevron)" />
            <polyline points="172,4 234,90 172,176" fill="none" stroke="#A3E635" strokeOpacity="0.45" strokeWidth="3" />
            <g transform="translate(226, 46)" stroke="#84CC16" strokeWidth="2.2" fill="none">
              <circle cx="36" cy="40" r="30" strokeOpacity="0.35" />
              <rect x="20" y="38" width="8" height="22" rx="1.5" fill="#65A30D" />
              <rect x="32" y="26" width="8" height="34" rx="1.5" fill="#A3E635" />
              <rect x="44" y="46" width="8" height="14" rx="1.5" fill="#84CC16" />
              <path d="M18 34 L34 18 L52 28" stroke="#FFFFFF" strokeWidth="2" />
            </g>
          </svg>

          <div className="relative z-10 h-full flex flex-col justify-between p-4 max-w-[66%]">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-lime-950/85">
              CortexLearn · Analytics
            </span>
            <div className="my-auto space-y-0.5 text-white drop-shadow-sm">
              <div className="text-[19px] font-black uppercase leading-[1.08] tracking-tight">
                DATA SCIENCE
              </div>
              <div className="text-[12px] font-bold tracking-wide text-lime-950/90">
                PROBABILITY &amp; STATS
              </div>
              <div className="pt-1 text-[10px] font-semibold text-white/95">
                Distributions · Cleaning · Series
              </div>
            </div>
            <div className="text-[10px] font-semibold text-lime-950/85">
              7 Modules · 20 Chapters · Labs
            </div>
          </div>
        </div>
      );

    // 4. Database Management Systems (SQL): Warm dark espresso + stacked 3D Solar Gold (#EAB308) database cylinders
    case 'sql':
      return (
        <div className="relative w-full h-full bg-gradient-to-br from-[#0F0C07] via-[#1C160C] to-[#261D07] overflow-hidden select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <radialGradient id="sql-glow" cx="76%" cy="55%" r="48%">
              <stop offset="0%" stopColor="#EAB308" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#EAB308" stopOpacity="0" />
            </radialGradient>
            <rect x="0" y="0" width="320" height="180" fill="url(#sql-glow)" />
            <g stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1">
              <line x1="24" y1="0" x2="24" y2="180" />
              <line x1="48" y1="0" x2="48" y2="180" />
              <line x1="72" y1="0" x2="72" y2="180" />
            </g>
            <g transform="translate(212, 34)">
              <ellipse cx="42" cy="16" rx="36" ry="12" fill="#FDE047" />
              <path d="M6 16 V38 C6 45 78 45 78 38 V16" fill="#CA8A04" />
              <ellipse cx="42" cy="38" rx="36" ry="12" fill="#EAB308" />
              <path d="M6 44 V66 C6 73 78 73 78 66 V44" fill="#A16207" />
              <ellipse cx="42" cy="66" rx="36" ry="12" fill="#CA8A04" />
              <path d="M6 72 V94 C6 101 78 101 78 94 V72" fill="#854D0E" />
              <ellipse cx="42" cy="94" rx="36" ry="12" fill="#EAB308" />
            </g>
          </svg>

          <div className="absolute bottom-3.5 right-4 z-10 px-3 py-1.5 rounded-lg bg-[#0B0D12]/95 border border-[#EAB308]/65 shadow-lg text-[#FDE047] font-black text-[15px] tracking-wider">
            SQL
          </div>

          <div className="relative z-10 h-full flex flex-col justify-between p-4 max-w-[65%]">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-zinc-400">
              CortexLearn · Relational
            </span>
            <div className="my-auto leading-[1.06]">
              <div className="text-[20px] font-extrabold text-[#FACC15] tracking-tight">
                Database
              </div>
              <div className="text-[19px] font-bold text-white tracking-tight">
                Management
                <br />
                Systems
              </div>
            </div>
            <div className="text-[10px] font-medium text-zinc-400">
              PostgreSQL · SQLite · CTEs
            </div>
          </div>
        </div>
      );

    // 5. Python for Machine Learning: Orchid Magenta (#D946EF) deep plum glow + waveform & neural nodes
    case 'ml':
      return (
        <div className="relative w-full h-full bg-gradient-to-br from-[#1B0924] via-[#3B0D4F] to-[#17092B] overflow-hidden select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <radialGradient id="ml-orb" cx="80%" cy="22%" r="55%">
              <stop offset="0%" stopColor="#E879F9" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#A21CAF" stopOpacity="0" />
            </radialGradient>
            <rect x="0" y="0" width="320" height="180" fill="url(#ml-orb)" />
            <path
              d="M148 30 Q 210 142 308 42"
              fill="none"
              stroke="#F0ABFC"
              strokeWidth="2.5"
              strokeOpacity="0.75"
            />
            <path
              d="M168 20 Q 222 115 304 34"
              fill="none"
              stroke="#D946EF"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <g fill="#2E0B3D" stroke="#F472B6" strokeWidth="1.8">
              <circle cx="215" cy="58" r="7" />
              <circle cx="215" cy="94" r="7" />
              <circle cx="268" cy="76" r="8.5" stroke="#F0ABFC" />
              <line x1="222" y1="60" x2="260" y2="75" stroke="#E879F9" strokeWidth="1.3" />
              <line x1="222" y1="92" x2="260" y2="77" stroke="#E879F9" strokeWidth="1.3" />
            </g>
            <g fill="#E879F9" fillOpacity="0.85">
              {[6, 12, 20, 14, 24, 10, 18, 8, 15, 22, 11].map((h, i) => (
                <rect key={i} x={18 + i * 7} y={136 - h / 2} width="3" height={h} rx="1.5" />
              ))}
            </g>
          </svg>

          <div className="relative z-10 h-full flex flex-col justify-between p-4 max-w-[68%]">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-fuchsia-200/80">
              CortexLearn · AI &amp; ML
            </span>
            <div className="my-auto space-y-1">
              <div className="text-[20px] font-black uppercase leading-[1.04] tracking-tight text-white">
                MACHINE
                <br />
                <span className="text-[#F0ABFC]">LEARNING</span>
              </div>
              <div className="text-[10.5px] font-bold tracking-wide text-pink-200">
                PYTHON · GRADIENT DESCENT
              </div>
            </div>
            <div className="text-[10px] font-medium text-fuchsia-200/80">
              Regression · Classification · Labs
            </div>
          </div>
        </div>
      );

    // 6. Full-Stack Web Dev: Vibrant Crimson Rose (#F43F5E) browser canvas + floating UI wireframe
    case 'web':
      return (
        <div className="relative w-full h-full bg-gradient-to-br from-[#2A0815] via-[#881337] to-[#4C0519] overflow-hidden select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <g transform="translate(178, 22)">
              <rect x="0" y="0" width="118" height="84" rx="8" fill="#1F0812" fillOpacity="0.92" stroke="#FDA4AF" strokeWidth="1.5" />
              <rect x="10" y="10" width="98" height="12" rx="3" fill="#4C0519" />
              <circle cx="18" cy="16" r="2.2" fill="#F43F5E" />
              <circle cx="26" cy="16" r="2.2" fill="#FB7185" />
              <circle cx="34" cy="16" r="2.2" fill="#FECDD3" />
              <rect x="10" y="30" width="44" height="44" rx="4" fill="#FB7185" />
              <rect x="60" y="30" width="48" height="18" rx="4" fill="#F43F5E" />
              <rect x="60" y="54" width="48" height="20" rx="4" fill="#FDA4AF" />
            </g>
            <rect x="276" y="114" width="24" height="24" rx="5" fill="#FFFFFF" />
            <text x="281" y="131" fill="#BE123C" fontSize="15" fontWeight="900">
              JS
            </text>
          </svg>

          <div className="relative z-10 h-full flex flex-col justify-between p-4 max-w-[60%]">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-rose-100/85">
              CortexLearn · Web Stack
            </span>
            <div className="my-auto space-y-1 text-white">
              <div className="text-[10px] font-bold uppercase tracking-widest text-rose-200">
                ASYNC &amp; DOM
              </div>
              <div className="text-[20px] font-black uppercase leading-[1.03] tracking-tight">
                FULL-STACK
                <br />
                WEB DEV
              </div>
            </div>
            <div className="inline-flex w-fit px-2 py-0.5 rounded bg-white/15 border border-white/25 text-[10px] font-semibold text-white">
              Event Loop · Promises · APIs
            </div>
          </div>
        </div>
      );

    // 7. Modern C++20 Systems: Electric Sapphire (#3B82F6) dark hardware monitor <C++>
    case 'cpp':
      return (
        <div className="relative w-full h-full bg-gradient-to-br from-[#090F1E] via-[#111E3A] to-[#0B162E] overflow-hidden select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <radialGradient id="cpp-screen-glow" cx="76%" cy="52%" r="42%">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
            </radialGradient>
            <rect x="0" y="0" width="320" height="180" fill="url(#cpp-screen-glow)" />
            <g transform="translate(172, 32)">
              <rect x="0" y="0" width="124" height="82" rx="7" fill="#090D18" stroke="#60A5FA" strokeOpacity="0.7" strokeWidth="2" />
              <rect x="8" y="8" width="108" height="64" rx="4" fill="#0D2042" />
              <text
                x="62"
                y="49"
                textAnchor="middle"
                fill="#93C5FD"
                fontSize="24"
                fontWeight="900"
                fontFamily="monospace"
              >
                &lt;C++&gt;
              </text>
              <rect x="46" y="84" width="32" height="10" fill="#334155" />
              <rect x="34" y="94" width="56" height="5" rx="2.5" fill="#475569" />
            </g>
          </svg>

          <div className="relative z-10 h-full flex flex-col justify-between p-4 max-w-[58%]">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-blue-300">
              CortexLearn · Systems
            </span>
            <div className="my-auto space-y-1.5">
              <div className="text-[19px] font-black uppercase leading-[1.06] tracking-tight text-white">
                MODERN <span className="text-[#60A5FA]">C++20</span>
                <br />
                SYSTEMS
              </div>
              <span className="inline-block px-2 py-0.5 rounded bg-[#2563EB] text-white text-[9.5px] font-extrabold uppercase">
                RAII · Smart Pointers
              </span>
            </div>
            <div className="text-[10px] font-medium text-blue-200/75">
              CppCoreGuidelines · 6 Labs
            </div>
          </div>
        </div>
      );

    // 8. Clean Python Core: Vibrant Emerald (#10B981) diagonal geometry + pipeline blocks
    case 'python':
      return (
        <div className="relative w-full h-full bg-[#091410] overflow-hidden select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <linearGradient id="py-emerald" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
            <polygon points="0,0 232,0 168,180 0,180" fill="url(#py-emerald)" />
            <g transform="translate(205, 42)" fill="#091410" stroke="#34D399" strokeWidth="1.8">
              <rect x="0" y="0" width="84" height="24" rx="5" />
              <rect x="12" y="36" width="84" height="24" rx="5" />
              <rect x="0" y="72" width="84" height="24" rx="5" />
              <circle cx="14" cy="12" r="3" fill="#34D399" />
              <circle cx="26" cy="48" r="3" fill="#6EE7B7" />
              <circle cx="14" cy="84" r="3" fill="#34D399" />
            </g>
          </svg>

          <div className="relative z-10 h-full flex flex-col justify-between p-4 max-w-[65%]">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-950/80">
              CortexLearn · Python 3.14
            </span>
            <div className="my-auto space-y-1">
              <span className="inline-block px-2 py-0.5 bg-white text-[#064E3B] font-black text-[14px] rounded-sm">
                PYTHON CORE
              </span>
              <div className="text-[19px] font-black uppercase leading-[1.06] tracking-tight text-white drop-shadow-sm">
                CLEAN SCRIPTING
                <br />
                &amp; FLOW
              </div>
            </div>
            <div className="text-[10px] font-semibold text-emerald-950/85">
              Generators · OOP · EAFP
            </div>
          </div>
        </div>
      );

    // 9. AI Agents & LLM Engineering: Arctic Teal (#14B8A6) cosmic orchestrator network
    case 'ai':
      return (
        <div className="relative w-full h-full bg-gradient-to-br from-[#06161B] via-[#0B2D36] to-[#081F26] overflow-hidden select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <radialGradient id="ai-glow" cx="80%" cy="40%" r="48%">
              <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
            </radialGradient>
            <rect x="0" y="0" width="320" height="180" fill="url(#ai-glow)" />
            <g transform="translate(185, 36)" stroke="#2DD4BF" strokeWidth="1.6" fill="#06161B">
              <circle cx="62" cy="54" r="20" stroke="#99F6E4" strokeWidth="2.2" />
              <line x1="62" y1="34" x2="62" y2="12" />
              <line x1="42" y1="54" x2="18" y2="30" />
              <line x1="42" y1="54" x2="18" y2="78" />
              <line x1="82" y1="54" x2="106" y2="30" />
              <line x1="82" y1="54" x2="106" y2="78" />
              <circle cx="62" cy="10" r="7" />
              <circle cx="15" cy="28" r="7" />
              <circle cx="15" cy="80" r="7" />
              <circle cx="109" cy="28" r="7" />
              <circle cx="109" cy="80" r="7" />
              <text x="62" y="59" textAnchor="middle" fill="#5EEAD4" fontSize="13" fontWeight="900">
                AI
              </text>
            </g>
          </svg>

          <div className="relative z-10 h-full flex flex-col justify-between p-4 max-w-[60%]">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-teal-300">
              CortexLearn · Agentic AI
            </span>
            <div className="my-auto space-y-1">
              <div className="text-[20px] font-black uppercase leading-[1.04] tracking-tight text-white">
                AI AGENTS &amp;
                <br />
                <span className="text-[#2DD4BF]">LLM SYSTEMS</span>
              </div>
              <span className="inline-block px-2 py-0.5 rounded bg-teal-400/20 border border-teal-300/40 text-teal-200 text-[9.5px] font-bold">
                Tools · RAG · Memory
              </span>
            </div>
            <div className="text-[10px] font-medium text-teal-100/75">
              Microsoft Open Curriculum
            </div>
          </div>
        </div>
      );
  }
};
