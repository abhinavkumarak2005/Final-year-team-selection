'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { clsx } from 'clsx';
import { CGPA_GROUP_META } from '@/lib/team-rules';
import type { CgpaGroup } from '@/lib/types';

const groupBadgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full font-medium tracking-tight whitespace-nowrap',
  {
    variants: {
      group: {
        1: 'bg-blue-500/12 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300 ring-1 ring-inset ring-blue-600/20 dark:ring-blue-400/25',
        2: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300 ring-1 ring-inset ring-emerald-600/20 dark:ring-emerald-400/25',
        3: 'bg-amber-500/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300 ring-1 ring-inset ring-amber-600/25 dark:ring-amber-400/25',
      },
      size: {
        sm: 'px-2 py-0.5 text-[11px]',
        md: 'px-2.5 py-1 text-xs',
      },
    },
    defaultVariants: {
      size: 'sm',
    },
  }
);

const dotColorMap: Record<CgpaGroup, string> = {
  1: 'bg-blue-600 dark:bg-blue-400',
  2: 'bg-emerald-600 dark:bg-emerald-400',
  3: 'bg-amber-600 dark:bg-amber-400',
};

interface GroupBadgeProps extends Omit<VariantProps<typeof groupBadgeVariants>, 'group'> {
  group: CgpaGroup;
  compact?: boolean;
  className?: string;
}

export function GroupBadge({ group, size, compact = false, className }: GroupBadgeProps) {
  const meta = CGPA_GROUP_META[group];
  return (
    <span className={clsx(groupBadgeVariants({ group, size }), className)}>
      <span
        aria-hidden="true"
        className={clsx('h-1.5 w-1.5 rounded-full shrink-0', dotColorMap[group])}
      />
      <span>{compact ? meta.label : meta.shortLabel}</span>
    </span>
  );
}
