import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  Eye,
  Flag,
  Info,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Wrench,
} from 'lucide-react';
import type { IssuePriority, IssueStatus } from '../types/civic';

const STATUS_META: Record<
  IssueStatus,
  { color: string; bg: string; border: string; icon: typeof Clock }
> = {
  Submitted: {
    color: 'text-slate-700 dark:text-slate-200',
    bg: 'bg-slate-100/90 dark:bg-[#1A2623]',
    border: 'border-slate-200 dark:border-[#2A3B36]',
    icon: Clock,
  },
  'Under Review': {
    color: 'text-amber-800 dark:text-amber-300',
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    border: 'border-amber-200 dark:border-amber-800/70',
    icon: Eye,
  },
  Assigned: {
    color: 'text-sky-800 dark:text-sky-300',
    bg: 'bg-sky-50 dark:bg-sky-950/50',
    border: 'border-sky-200 dark:border-sky-800/70',
    icon: UserCheck,
  },
  'In Progress': {
    color: 'text-emerald-900 dark:text-emerald-300',
    bg: 'bg-emerald-50 dark:bg-emerald-950/50',
    border: 'border-emerald-200 dark:border-emerald-800/70',
    icon: Wrench,
  },
  Resolved: {
    color: 'text-[#14532D] dark:text-emerald-300',
    bg: 'bg-emerald-50 dark:bg-emerald-950/50',
    border: 'border-emerald-300 dark:border-emerald-700/80',
    icon: CheckCircle2,
  },
  Verified: {
    color: 'text-white',
    bg: 'bg-[#14532D] dark:bg-emerald-700',
    border: 'border-[#14532D] dark:border-emerald-600',
    icon: ShieldCheck,
  },
  Reopened: {
    color: 'text-[#DC2626] dark:text-red-300',
    bg: 'bg-red-50 dark:bg-red-950/50',
    border: 'border-red-200 dark:border-red-800/70',
    icon: RotateCcw,
  },
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.Submitted;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap shrink-0 ${meta.bg} ${meta.color} ${meta.border}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

const PRIORITY_META: Record<IssuePriority, { color: string; label: string }> = {
  Low: { color: 'text-slate-600 dark:text-slate-400', label: 'Low' },
  Medium: { color: 'text-amber-700 dark:text-amber-400', label: 'Medium' },
  High: { color: 'text-orange-700 dark:text-orange-400', label: 'High' },
  Critical: { color: 'text-[#DC2626] dark:text-red-400', label: 'Critical' },
};

export function PriorityIndicator({ priority }: { priority: IssuePriority }) {
  const meta = PRIORITY_META[priority] ?? PRIORITY_META.Medium;
  const Icon = priority === 'Critical' ? AlertCircle : Flag;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${meta.color}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}

export function DataSourceNotice({
  source,
  compact = false,
}: {
  source: 'firestore' | 'demonstration';
  compact?: boolean;
}) {
  if (source === 'firestore') {
    return (
      <div className="inline-flex items-center gap-2 text-xs font-medium text-[#14532D] dark:text-emerald-400">
        <Database className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
        <span>Connected to live Firestore civic records</span>
      </div>
    );
  }
  return (
    <div
      className={`flex items-start gap-2.5 rounded-lg border border-amber-200/90 bg-amber-50/75 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 ${
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
      }`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
      <div>
        <span className="font-semibold">Demonstration Dataset Active:</span>{' '}
        <span className="text-amber-800 dark:text-amber-300">
          No live database issues have been submitted yet. Showing clearly labeled sample civic records
          until real reports are filed or seeded in Firestore.
        </span>
      </div>
    </div>
  );
}
