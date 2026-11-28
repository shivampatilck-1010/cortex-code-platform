import type { CSSProperties } from 'react';
import type { CoursePosterConfig } from '@/types/learn';

export interface CourseThemeTokens {
  id: string;
  name: string;
  accentHex: string;
  strongHex: string;
  lightInkHex: string;
  buttonFgHex: string;
  accentRgb: string;
  strongRgb: string;
  inkRgb: string;
  fgRgb: string;
}

const COURSE_THEMES_BY_KEY: Record<string, CourseThemeTokens> = {
  dsa: {
    id: 'dsa',
    name: 'Flame Tangerine',
    accentHex: '#F97316',
    strongHex: '#EA580C',
    lightInkHex: '#C2410C',
    buttonFgHex: '#FFFFFF',
    accentRgb: '249 115 22',
    strongRgb: '234 88 12',
    inkRgb: '194 65 12',
    fgRgb: '255 255 255',
  },
  python: {
    id: 'python',
    name: 'Emerald Forest',
    accentHex: '#10B981',
    strongHex: '#059669',
    lightInkHex: '#047857',
    buttonFgHex: '#FFFFFF',
    accentRgb: '16 185 129',
    strongRgb: '5 150 105',
    inkRgb: '4 120 87',
    fgRgb: '255 255 255',
  },
  sql: {
    id: 'sql',
    name: 'Solar Gold',
    accentHex: '#EAB308',
    strongHex: '#CA8A04',
    lightInkHex: '#A16207',
    buttonFgHex: '#111827',
    accentRgb: '234 179 8',
    strongRgb: '202 138 4',
    inkRgb: '161 98 7',
    fgRgb: '17 24 39',
  },
  cpp: {
    id: 'cpp',
    name: 'Electric Sapphire',
    accentHex: '#3B82F6',
    strongHex: '#2563EB',
    lightInkHex: '#1D4ED8',
    buttonFgHex: '#FFFFFF',
    accentRgb: '59 130 246',
    strongRgb: '37 99 235',
    inkRgb: '29 78 216',
    fgRgb: '255 255 255',
  },
  ai: {
    id: 'ai',
    name: 'Arctic Teal',
    accentHex: '#14B8A6',
    strongHex: '#0D9488',
    lightInkHex: '#0F766E',
    buttonFgHex: '#FFFFFF',
    accentRgb: '20 184 166',
    strongRgb: '13 148 136',
    inkRgb: '15 118 110',
    fgRgb: '255 255 255',
  },
  ml: {
    id: 'ml',
    name: 'Orchid Magenta',
    accentHex: '#D946EF',
    strongHex: '#A21CAF',
    lightInkHex: '#86198F',
    buttonFgHex: '#FFFFFF',
    accentRgb: '217 70 239',
    strongRgb: '162 28 175',
    inkRgb: '134 25 143',
    fgRgb: '255 255 255',
  },
  web: {
    id: 'web',
    name: 'Crimson Rose',
    accentHex: '#F43F5E',
    strongHex: '#E11D48',
    lightInkHex: '#BE123C',
    buttonFgHex: '#FFFFFF',
    accentRgb: '244 63 94',
    strongRgb: '225 29 72',
    inkRgb: '190 18 60',
    fgRgb: '255 255 255',
  },
  security: {
    id: 'security',
    name: 'Royal Indigo',
    accentHex: '#6366F1',
    strongHex: '#4F46E5',
    lightInkHex: '#4338CA',
    buttonFgHex: '#FFFFFF',
    accentRgb: '99 102 241',
    strongRgb: '79 70 229',
    inkRgb: '67 56 202',
    fgRgb: '255 255 255',
  },
  data: {
    id: 'data',
    name: 'Electric Lime',
    accentHex: '#84CC16',
    strongHex: '#65A30D',
    lightInkHex: '#4D7C0F',
    buttonFgHex: '#0F172A',
    accentRgb: '132 204 22',
    strongRgb: '101 163 13',
    inkRgb: '77 124 15',
    fgRgb: '15 23 42',
  },
};

const SLUG_TO_MOTIF: Record<string, string> = {
  'python-dsa': 'dsa',
  'python-dsa-mastery': 'dsa',
  'python-programming-core': 'python',
  'python-programming-foundations': 'python',
  'sql-design': 'sql',
  'sql-relational-design': 'sql',
  'cpp-systems': 'cpp',
  'modern-cpp-systems': 'cpp',
  'ai-agents': 'ai',
  'ai-agents-llm-engineering': 'ai',
  'ml-foundations': 'ml',
  'applied-machine-learning-foundations': 'ml',
  'web-js-architecture': 'web',
  'modern-js-web-architecture': 'web',
  'cyber-security-basics': 'security',
  'applied-crypto-secure-systems': 'security',
  'data-science-pipelines': 'data',
  'statistical-thinking-data-pipelines': 'data',
};

function hexToRgbTriplet(hex: string): string | null {
  const m = hex.trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return null;
  const val = parseInt(m[1], 16);
  return `${(val >> 16) & 255} ${(val >> 8) & 255} ${val & 255}`;
}

export function getCourseThemeTokens(course?: {
  id?: string;
  slug?: string;
  poster?: CoursePosterConfig;
}): CourseThemeTokens {
  const motif =
    course?.poster?.motif ||
    (course?.slug ? SLUG_TO_MOTIF[course.slug] : undefined) ||
    (course?.id ? SLUG_TO_MOTIF[course.id] : undefined) ||
    'dsa';

  const preset = COURSE_THEMES_BY_KEY[motif];
  if (preset) {
    return preset;
  }

  const customRgb = course?.poster?.accentHex ? hexToRgbTriplet(course.poster.accentHex) : null;
  const strongRgb = course?.poster?.secondaryHex ? hexToRgbTriplet(course.poster.secondaryHex) : null;
  if (customRgb) {
    return {
      id: motif,
      name: motif,
      accentHex: course!.poster!.accentHex,
      strongHex: course?.poster?.secondaryHex || course!.poster!.accentHex,
      lightInkHex: course?.poster?.secondaryHex || course!.poster!.accentHex,
      buttonFgHex: '#FFFFFF',
      accentRgb: customRgb,
      strongRgb: strongRgb || customRgb,
      inkRgb: strongRgb || customRgb,
      fgRgb: '255 255 255',
    };
  }

  return COURSE_THEMES_BY_KEY.dsa;
}

export function getCourseThemeStyle(course?: {
  id?: string;
  slug?: string;
  poster?: CoursePosterConfig;
}): CSSProperties {
  const tokens = getCourseThemeTokens(course);
  return {
    '--course-accent-rgb': tokens.accentRgb,
    '--course-strong-rgb': tokens.strongRgb,
    '--course-ink-rgb': tokens.inkRgb,
    '--course-fg-rgb': tokens.fgRgb,
  } as CSSProperties;
}
