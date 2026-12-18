import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Wrench,
  Database,
  Info,
} from 'lucide-react';
import type { IssuePriority, IssueStatus } from '../types/civic';

const STATUS_META: Record<
  IssueStatus,
  { color: string; bg: string; border: string; icon: typeof Clock }
> = {
  Submitted: {
    color: 'text-slate-700',
    bg: 'bg-slate-100',
    border: 'border-slate-200',
    icon: Clock,
  },
  'Under Review': {
    color: 'text-amber-800',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    icon: Eye,
  },
  Assigned: {
    color: 'text-sky-800',
    bg: 'bg-sky-50',
    border: 'border-sky-200',
    icon: UserCheck,
  },
  'In Progress': {
    color: 'text-emerald-900',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    icon: Wrench,
  },
  Resolved: {
    color: 'text-[#14532D]',
    bg: 'bg-emerald-50',
    border: 'border-emerald-300',
    icon: CheckCircle2,
  },
  Verified: {
    color: 'text-white',
    bg: 'bg-[#14532D]',
    border: 'border-[#14532D]',
    icon: ShieldCheck,
  },
  Reopened: {
    color: 'text-[#DC2626]',
    bg: 'bg-red-50',
    border: 'border-red-200',
    icon: RotateCcw,
  },
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.Submitted;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${meta.bg} ${meta.color} ${meta.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

const PRIORITY_META: Record<IssuePriority, { color: string; label: string }> = {
  Low: { color: 'text-slate-600', label: 'Low' },
  Medium: { color: 'text-amber-700', label: 'Medium' },
  High: { color: 'text-orange-700', label: 'High' },
  Critical: { color: 'text-[#DC2626]', label: 'Critical' },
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
      <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-medium text-[#14532D]">
        <Database className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
        <span>Connected to live Firestore civic records</span>
      </div>
    );
  }
  return (
    <div
      className={`flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/80 text-amber-900 ${
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
      }`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
      <div>
        <span className="font-semibold">Demonstration Dataset Active:</span>{' '}
        <span className="text-amber-800">
          No live database issues have been submitted yet. Showing clearly labeled sample civic records
          until real reports are filed or seeded in Firestore.
        </span>
      </div>
    </div>
  );
}
