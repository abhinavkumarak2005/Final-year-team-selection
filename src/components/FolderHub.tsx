'use client';

import NumberFlow from '@number-flow/react';
import { ArrowRight, CheckCircle2, MailCheck, ShieldCheck, Users } from 'lucide-react';
import { CGPA_GROUP_META, ENFORCE_DISTINCT_CGPA_GROUPS } from '@/lib/team-rules';
import { GroupBadge } from '@/components/GroupBadge';
import type { DashboardBootstrapResponse } from '@/lib/types';

interface FolderHubProps {
  stats: DashboardBootstrapResponse['stats'];
  hasActiveOtpSession: boolean;
  onOpenSelectTeam: () => void;
  onOpenViewTeams: () => void;
}

export function FolderHub({
  stats,
  hasActiveOtpSession,
  onOpenSelectTeam,
  onOpenViewTeams,
}: FolderHubProps) {
  return (
    <div className="space-y-8">
      <section aria-labelledby="hub-heading" className="pt-2">
        <div className="max-w-2xl">
          <p className="eyebrow text-[var(--ink-muted)]">
            B.Tech CSE · Section A · Batch 2023–2027
          </p>
          <h1
            id="hub-heading"
            className="display-title mt-2 text-3xl font-semibold text-[var(--ink)] sm:text-4xl"
          >
            Team Formation Workspace
          </h1>
          <p className="mt-3 text-base text-[var(--ink-secondary)]">
            {ENFORCE_DISTINCT_CGPA_GROUPS
              ? 'Form balanced 2–3 member project teams across CGPA tiers. Every member confirms consent via an individual OTP sent to their '
              : 'Form 2–3 member project teams with any classmates in the section. Every member confirms consent via an individual OTP sent to their '}
            <code className="rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 text-[13px] font-medium text-[var(--ink)]">
              @ptuniv.edu.in
            </code>{' '}
            college email.
          </p>
        </div>

        {/* Two Prominent Folder Portals */}
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Folder 1: Select a Team */}
          <button
            type="button"
            onClick={onOpenSelectTeam}
            className="folder-portal pressable group relative flex flex-col justify-between rounded-[24px] p-7 text-start surface-card cursor-pointer focus-visible:outline-none"
          >
            <div>
              <div className="flex items-start justify-between gap-4">
                {/* Tactile macOS-style Folder Illustration */}
                <div
                  aria-hidden="true"
                  className="relative h-28 w-36 shrink-0 select-none"
                >
                  {/* Folder back tab */}
                  <div className="absolute inset-x-0 top-2 h-24 rounded-2xl bg-gradient-to-b from-blue-600 to-blue-700 shadow-sm">
                    <div className="absolute -top-2.5 left-0 h-5 w-14 rounded-t-xl bg-blue-600" />
                  </div>
                  {/* Peeking white sheets inside folder */}
                  <div className="folder-sheet-back absolute left-3 right-5 top-3.5 h-16 rounded-xl bg-white/90 p-2.5 shadow-sm ring-1 ring-black/5">
                    <div className="h-1.5 w-12 rounded-full bg-blue-200" />
                    <div className="mt-1.5 h-1.5 w-20 rounded-full bg-slate-200" />
                  </div>
                  <div className="folder-sheet-front absolute left-4 right-3 top-5 h-16 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-black/5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-blue-500" />
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      <span className="h-2 w-2 rounded-full bg-amber-500" />
                    </div>
                    <div className="mt-2 h-1.5 w-16 rounded-full bg-slate-200" />
                  </div>
                  {/* Translucent front folder body */}
                  <div className="folder-flap absolute inset-x-0 bottom-0 top-9 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-500 p-3.5 shadow-md ring-1 ring-inset ring-white/35 flex items-end justify-between">
                    <Users className="h-6 w-6 text-white/90" strokeWidth={1.75} />
                    <span className="rounded-full bg-white/22 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                      New Batch
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-400/15 dark:text-blue-300 tabular-nums">
                    <NumberFlow value={stats.availableStudents} /> available
                  </span>
                  {hasActiveOtpSession && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                      OTP session in progress
                    </span>
                  )}
                </div>
              </div>

              <h2 className="section-title mt-6 text-2xl font-semibold text-[var(--ink)]">
                Select a Team
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {ENFORCE_DISTINCT_CGPA_GROUPS
                  ? 'Pick 2 or 3 unassigned classmates from different CGPA groups, identify who you are as the Team Leader, and verify everyone via email OTP.'
                  : 'Pick any 2 or 3 unassigned classmates, identify who you are as the Team Leader, and verify everyone via email OTP.'}
              </p>
            </div>

            <div className="mt-7 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                {hasActiveOtpSession ? 'Resume pending OTP verification' : 'Start team selection'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 py-1.5 text-xs font-semibold text-[var(--surface)]">
                <span>{hasActiveOtpSession ? 'Resume' : 'Open Folder'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
          </button>

          {/* Folder 2: View Existing Teams */}
          <button
            type="button"
            onClick={onOpenViewTeams}
            className="folder-portal pressable group relative flex flex-col justify-between rounded-[24px] p-7 text-start surface-card cursor-pointer focus-visible:outline-none"
          >
            <div>
              <div className="flex items-start justify-between gap-4">
                {/* Tactile macOS-style Folder Illustration (Emerald / Confirmed) */}
                <div
                  aria-hidden="true"
                  className="relative h-28 w-36 shrink-0 select-none"
                >
                  <div className="absolute inset-x-0 top-2 h-24 rounded-2xl bg-gradient-to-b from-emerald-700 to-emerald-800 shadow-sm">
                    <div className="absolute -top-2.5 left-0 h-5 w-14 rounded-t-xl bg-emerald-700" />
                  </div>
                  <div className="folder-sheet-back absolute left-3 right-5 top-3.5 h-16 rounded-xl bg-white/90 p-2.5 shadow-sm ring-1 ring-black/5">
                    <div className="h-1.5 w-14 rounded-full bg-emerald-200" />
                    <div className="mt-1.5 h-1.5 w-16 rounded-full bg-slate-200" />
                  </div>
                  <div className="folder-sheet-front absolute left-4 right-3 top-5 h-16 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-black/5">
                    <div className="flex items-center justify-between">
                      <span className="h-1.5 w-10 rounded-full bg-slate-300" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    </div>
                    <div className="mt-2 h-1.5 w-20 rounded-full bg-slate-200" />
                  </div>
                  <div className="folder-flap absolute inset-x-0 bottom-0 top-9 rounded-2xl bg-gradient-to-b from-emerald-400 to-teal-600 p-3.5 shadow-md ring-1 ring-inset ring-white/35 flex items-end justify-between">
                    <ShieldCheck className="h-6 w-6 text-white/95" strokeWidth={1.75} />
                    <span className="rounded-full bg-white/22 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                      Verified
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300 tabular-nums">
                    <NumberFlow value={stats.totalTeams} /> confirmed{' '}
                    {stats.totalTeams === 1 ? 'team' : 'teams'}
                  </span>
                  <span className="text-[11px] font-medium text-[var(--ink-muted)] tabular-nums">
                    <NumberFlow value={stats.teamedStudents} /> of {stats.totalStudents} teamed
                  </span>
                </div>
              </div>

              <h2 className="section-title mt-6 text-2xl font-semibold text-[var(--ink)]">
                View Existing Teams
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                Browse confirmed batches locked in Supabase, see who formed each team as Leader,
                and inspect the full CSE-A nominal roll availability.
              </p>
            </div>

            <div className="mt-7 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Synced live with Supabase
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-muted)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink)]">
                <span>View Directory</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* Class Balance & Rules Strip */}
      <section
        aria-labelledby="rules-heading"
        className="surface-card rounded-[20px] p-6"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 id="rules-heading" className="text-sm font-semibold text-[var(--ink)]">
              Batch Formation Rules &amp; CGPA Tier Availability
            </h2>
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--ink-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>2 to 3 students per team</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>
                  {ENFORCE_DISTINCT_CGPA_GROUPS
                    ? 'All members from different CGPA groups (no duplicate group)'
                    : 'Any CGPA group combination allowed'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MailCheck className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>Individual OTP consent from all 2–3 PTU emails</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:min-w-[540px]">
            {stats.groups.map((g) => {
              const meta = CGPA_GROUP_META[g.group];
              return (
                <div
                  key={g.group}
                  className="rounded-xl bg-[var(--surface-subtle)] p-3.5 surface-hairline"
                >
                  <div className="flex items-center justify-between gap-2">
                    <GroupBadge group={g.group} compact />
                    <span className="text-[11px] font-medium text-[var(--ink-muted)] tabular-nums whitespace-nowrap">
                      {g.total} total
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-2">
                    <span className="text-lg font-semibold text-[var(--ink)] tabular-nums whitespace-nowrap shrink-0">
                      <NumberFlow value={g.available} />{' '}
                      <span className="text-xs font-normal text-[var(--ink-muted)]">left</span>
                    </span>
                    <span className="text-[11px] text-[var(--ink-muted)] text-end">
                      {meta.ruleText}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
