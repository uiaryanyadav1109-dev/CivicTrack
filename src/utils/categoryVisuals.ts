import {
  Ban,
  Building2,
  CloudFog,
  Construction,
  Droplets,
  Footprints,
  Lightbulb,
  PawPrint,
  ShieldAlert,
  Sparkles,
  TrafficCone,
  Trash2,
  Trees,
  Waves,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export type CategoryIllustrationKind =
  | 'road'
  | 'waste'
  | 'water'
  | 'drainage'
  | 'streetlight'
  | 'electricity'
  | 'safety'
  | 'traffic'
  | 'toilet'
  | 'park'
  | 'footpath'
  | 'encroachment'
  | 'pollution'
  | 'animal'
  | 'infrastructure'
  | 'other';

export interface CategoryVisualMeta {
  id: string;
  icon: LucideIcon;
  illustration: CategoryIllustrationKind;
  accentHex: string;
  badgeClass: string;
  iconSurfaceClass: string;
  selectedBorderClass: string;
}

const CATEGORY_VISUAL_MAP: Record<string, CategoryVisualMeta> = {
  'roads-potholes': {
    id: 'roads-potholes',
    icon: Construction,
    illustration: 'road',
    accentHex: '#EA580C',
    badgeClass:
      'border-orange-200/80 bg-orange-50/80 text-orange-800 dark:border-orange-800/60 dark:bg-orange-950/40 dark:text-orange-300',
    iconSurfaceClass:
      'border-orange-200/80 bg-orange-50 text-orange-700 dark:border-orange-800/60 dark:bg-orange-950/50 dark:text-orange-300',
    selectedBorderClass: 'border-orange-500/70 bg-orange-50/50 dark:bg-orange-950/25',
  },
  'garbage-sanitation': {
    id: 'garbage-sanitation',
    icon: Trash2,
    illustration: 'waste',
    accentHex: '#16A34A',
    badgeClass:
      'border-green-200/80 bg-green-50/80 text-green-800 dark:border-green-800/60 dark:bg-green-950/40 dark:text-green-300',
    iconSurfaceClass:
      'border-green-200/80 bg-green-50 text-green-700 dark:border-green-800/60 dark:bg-green-950/50 dark:text-green-300',
    selectedBorderClass: 'border-green-500/70 bg-green-50/50 dark:bg-green-950/25',
  },
  'water-supply': {
    id: 'water-supply',
    icon: Droplets,
    illustration: 'water',
    accentHex: '#2563EB',
    badgeClass:
      'border-blue-200/80 bg-blue-50/80 text-blue-800 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300',
    iconSurfaceClass:
      'border-blue-200/80 bg-blue-50 text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300',
    selectedBorderClass: 'border-blue-500/70 bg-blue-50/50 dark:bg-blue-950/25',
  },
  'drainage-waterlogging': {
    id: 'drainage-waterlogging',
    icon: Waves,
    illustration: 'drainage',
    accentHex: '#0D9488',
    badgeClass:
      'border-teal-200/80 bg-teal-50/80 text-teal-800 dark:border-teal-800/60 dark:bg-teal-950/40 dark:text-teal-300',
    iconSurfaceClass:
      'border-teal-200/80 bg-teal-50 text-teal-700 dark:border-teal-800/60 dark:bg-teal-950/50 dark:text-teal-300',
    selectedBorderClass: 'border-teal-500/70 bg-teal-50/50 dark:bg-teal-950/25',
  },
  streetlights: {
    id: 'streetlights',
    icon: Lightbulb,
    illustration: 'streetlight',
    accentHex: '#D97706',
    badgeClass:
      'border-amber-200/80 bg-amber-50/80 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
    iconSurfaceClass:
      'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
    selectedBorderClass: 'border-amber-500/70 bg-amber-50/50 dark:bg-amber-950/25',
  },
  electricity: {
    id: 'electricity',
    icon: Zap,
    illustration: 'electricity',
    accentHex: '#D97706',
    badgeClass:
      'border-amber-200/80 bg-amber-50/80 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
    iconSurfaceClass:
      'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
    selectedBorderClass: 'border-amber-500/70 bg-amber-50/50 dark:bg-amber-950/25',
  },
  'public-toilets': {
    id: 'public-toilets',
    icon: Sparkles,
    illustration: 'toilet',
    accentHex: '#0891B2',
    badgeClass:
      'border-cyan-200/80 bg-cyan-50/80 text-cyan-800 dark:border-cyan-800/60 dark:bg-cyan-950/40 dark:text-cyan-300',
    iconSurfaceClass:
      'border-cyan-200/80 bg-cyan-50 text-cyan-700 dark:border-cyan-800/60 dark:bg-cyan-950/50 dark:text-cyan-300',
    selectedBorderClass: 'border-cyan-500/70 bg-cyan-50/50 dark:bg-cyan-950/25',
  },
  'parks-open-spaces': {
    id: 'parks-open-spaces',
    icon: Trees,
    illustration: 'park',
    accentHex: '#059669',
    badgeClass:
      'border-emerald-200/80 bg-emerald-50/80 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
    iconSurfaceClass:
      'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300',
    selectedBorderClass: 'border-emerald-500/70 bg-emerald-50/50 dark:bg-emerald-950/25',
  },
  'footpaths-pedestrian': {
    id: 'footpaths-pedestrian',
    icon: Footprints,
    illustration: 'footpath',
    accentHex: '#4F46E5',
    badgeClass:
      'border-indigo-200/80 bg-indigo-50/80 text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300',
    iconSurfaceClass:
      'border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300',
    selectedBorderClass: 'border-indigo-500/70 bg-indigo-50/50 dark:bg-indigo-950/25',
  },
  encroachment: {
    id: 'encroachment',
    icon: Ban,
    illustration: 'encroachment',
    accentHex: '#4F46E5',
    badgeClass:
      'border-indigo-200/80 bg-indigo-50/80 text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300',
    iconSurfaceClass:
      'border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300',
    selectedBorderClass: 'border-indigo-500/70 bg-indigo-50/50 dark:bg-indigo-950/25',
  },
  'traffic-signals-signs': {
    id: 'traffic-signals-signs',
    icon: TrafficCone,
    illustration: 'traffic',
    accentHex: '#475569',
    badgeClass:
      'border-slate-300/80 bg-slate-100/80 text-slate-800 dark:border-slate-700/80 dark:bg-slate-800/60 dark:text-slate-200',
    iconSurfaceClass:
      'border-slate-300/80 bg-slate-100 text-slate-700 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-200',
    selectedBorderClass: 'border-slate-500/70 bg-slate-100/60 dark:bg-slate-800/40',
  },
  'public-infrastructure': {
    id: 'public-infrastructure',
    icon: Building2,
    illustration: 'infrastructure',
    accentHex: '#B45309',
    badgeClass:
      'border-amber-200/80 bg-amber-50/70 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200',
    iconSurfaceClass:
      'border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/45 dark:text-amber-200',
    selectedBorderClass: 'border-amber-600/60 bg-amber-50/50 dark:bg-amber-950/25',
  },
  'stray-animals': {
    id: 'stray-animals',
    icon: PawPrint,
    illustration: 'animal',
    accentHex: '#E11D48',
    badgeClass:
      'border-rose-200/80 bg-rose-50/80 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300',
    iconSurfaceClass:
      'border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300',
    selectedBorderClass: 'border-rose-500/70 bg-rose-50/50 dark:bg-rose-950/25',
  },
  'air-noise-pollution': {
    id: 'air-noise-pollution',
    icon: CloudFog,
    illustration: 'pollution',
    accentHex: '#7C3AED',
    badgeClass:
      'border-violet-200/80 bg-violet-50/80 text-violet-800 dark:border-violet-800/60 dark:bg-violet-950/40 dark:text-violet-300',
    iconSurfaceClass:
      'border-violet-200/80 bg-violet-50 text-violet-700 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-300',
    selectedBorderClass: 'border-violet-500/70 bg-violet-50/50 dark:bg-violet-950/25',
  },
  'public-safety': {
    id: 'public-safety',
    icon: ShieldAlert,
    illustration: 'safety',
    accentHex: '#DC2626',
    badgeClass:
      'border-red-200/80 bg-red-50/80 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300',
    iconSurfaceClass:
      'border-red-200/80 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-300',
    selectedBorderClass: 'border-red-500/70 bg-red-50/50 dark:bg-red-950/25',
  },
  'other-civic': {
    id: 'other-civic',
    icon: ShieldAlert,
    illustration: 'other',
    accentHex: '#DC2626',
    badgeClass:
      'border-red-200/80 bg-red-50/80 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300',
    iconSurfaceClass:
      'border-red-200/80 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-300',
    selectedBorderClass: 'border-red-500/70 bg-red-50/50 dark:bg-red-950/25',
  },
};

export function getCategoryVisual(categoryId?: string): CategoryVisualMeta {
  if (!categoryId) return CATEGORY_VISUAL_MAP['other-civic'];
  return CATEGORY_VISUAL_MAP[categoryId] ?? CATEGORY_VISUAL_MAP['other-civic'];
}

export const ALL_CATEGORY_VISUAL_IDS = Object.keys(CATEGORY_VISUAL_MAP);
