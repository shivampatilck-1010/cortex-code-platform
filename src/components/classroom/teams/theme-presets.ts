import { ThemePresetId } from '@/lib/classroom/models';

export interface ThemePresetDefinition {
  id: ThemePresetId;
  name: string;
  description: string;
  imageUrl: string;
  cardBg: string;
  cardBorder: string;
  headerGradient: string;
  badgeBg: string;
  badgeText: string;
  accentColor: string;
  previewColors: [string, string, string];
}

export const THEME_PRESETS: Record<ThemePresetId, ThemePresetDefinition> = {
  cortex_signature: {
    id: 'cortex_signature',
    name: 'Amber Stone',
    description: 'Warm sunlight across dark textured basalt',
    imageUrl: '/themes/cortex_signature.jpg',
    cardBg: 'bg-[#111216]',
    cardBorder: 'border-white/[0.08]',
    headerGradient: 'from-[#FF9100]/15 to-transparent',
    badgeBg: 'bg-white/[0.06] border-white/[0.1]',
    badgeText: 'text-zinc-200',
    accentColor: '#FF9100',
    previewColors: ['#111216', '#282A36', '#FF9100'],
  },
  aurora: {
    id: 'aurora',
    name: 'Nordic Fjord',
    description: 'Calm twilight sky over coastal mountain silhouettes',
    imageUrl: '/themes/aurora.jpg',
    cardBg: 'bg-[#111216]',
    cardBorder: 'border-white/[0.08]',
    headerGradient: 'from-slate-800/30 to-transparent',
    badgeBg: 'bg-white/[0.06] border-white/[0.1]',
    badgeText: 'text-zinc-200',
    accentColor: '#38BDF8',
    previewColors: ['#0D1527', '#1E293B', '#38BDF8'],
  },
  neural: {
    id: 'neural',
    name: 'Sculpted Plaster',
    description: 'Matte ceramic and plaster arches in soft light',
    imageUrl: '/themes/neural.jpg',
    cardBg: 'bg-[#111216]',
    cardBorder: 'border-white/[0.08]',
    headerGradient: 'from-stone-700/25 to-transparent',
    badgeBg: 'bg-white/[0.06] border-white/[0.1]',
    badgeText: 'text-zinc-200',
    accentColor: '#A8A29E',
    previewColors: ['#1C1917', '#44403C', '#D6D3D1'],
  },
  circuit: {
    id: 'circuit',
    name: 'Brushed Alloy',
    description: 'Machined space-gray aluminum and matte carbon',
    imageUrl: '/themes/circuit.jpg',
    cardBg: 'bg-[#111216]',
    cardBorder: 'border-white/[0.08]',
    headerGradient: 'from-zinc-700/25 to-transparent',
    badgeBg: 'bg-white/[0.06] border-white/[0.1]',
    badgeText: 'text-zinc-200',
    accentColor: '#A1A1AA',
    previewColors: ['#18181B', '#3F3F46', '#A1A1AA'],
  },
  midnight: {
    id: 'midnight',
    name: 'Misty Ridge',
    description: 'Evening mist drifting across pine mountain hills',
    imageUrl: '/themes/midnight.jpg',
    cardBg: 'bg-[#111216]',
    cardBorder: 'border-white/[0.08]',
    headerGradient: 'from-slate-800/30 to-transparent',
    badgeBg: 'bg-white/[0.06] border-white/[0.1]',
    badgeText: 'text-zinc-200',
    accentColor: '#60A5FA',
    previewColors: ['#0A0D14', '#1E293B', '#60A5FA'],
  },
  ocean: {
    id: 'ocean',
    name: 'Open Water',
    description: 'Deep ocean ripples photographed from above',
    imageUrl: '/themes/ocean.jpg',
    cardBg: 'bg-[#111216]',
    cardBorder: 'border-white/[0.08]',
    headerGradient: 'from-teal-900/25 to-transparent',
    badgeBg: 'bg-white/[0.06] border-white/[0.1]',
    badgeText: 'text-zinc-200',
    accentColor: '#2DD4BF',
    previewColors: ['#0A1821', '#153447', '#2DD4BF'],
  },
  emerald: {
    id: 'emerald',
    name: 'Forest Canopy',
    description: 'Tall evergreens and morning mist in overcast light',
    imageUrl: '/themes/emerald.jpg',
    cardBg: 'bg-[#111216]',
    cardBorder: 'border-white/[0.08]',
    headerGradient: 'from-emerald-950/30 to-transparent',
    badgeBg: 'bg-white/[0.06] border-white/[0.1]',
    badgeText: 'text-zinc-200',
    accentColor: '#34D399',
    previewColors: ['#0E1A14', '#1C3628', '#34D399'],
  },
  paper: {
    id: 'paper',
    name: 'Gallery Stone',
    description: 'Warm architectural concrete and clean shadow lines',
    imageUrl: '/themes/paper.jpg',
    cardBg: 'bg-[#111216]',
    cardBorder: 'border-white/[0.08]',
    headerGradient: 'from-zinc-500/15 to-transparent',
    badgeBg: 'bg-white/[0.06] border-white/[0.1]',
    badgeText: 'text-zinc-200',
    accentColor: '#E4E4E7',
    previewColors: ['#27272A', '#52525B', '#E4E4E7'],
  },
};

export const THEME_PRESET_LIST = Object.values(THEME_PRESETS);
