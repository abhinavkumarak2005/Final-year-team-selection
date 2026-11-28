'use client';

import { useMemo, useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import NumberFlow from '@number-flow/react';
import { ArrowLeft, Crown, Plus, Search, ShieldCheck, Users } from 'lucide-react';
import { GroupBadge } from '@/components/GroupBadge';
import { ENFORCE_DISTINCT_CGPA_GROUPS } from '@/lib/team-rules';
import type { ConfirmedTeam, Student } from '@/lib/types';

interface ConfirmedTeamsViewProps {
  teams: ConfirmedTeam[];
  students: Student[];
  takenRegNos: Record<string, { teamId: string; teamNumber: number; isLeader: boolean }>;
  onBack: () => void;
  onCreateTeam: () => void;
}

export function ConfirmedTeamsView({
  teams,
  students,
  takenRegNos,
  onBack,
  onCreateTeam,
}: ConfirmedTeamsViewProps) {
  const [tab, setTab] = useState<'teams' | 'roster'>('teams');
  const [query, setQuery] = useState('');

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter(
      (t) =>
        `team ${t.teamNumber}`.includes(q) ||
        `#${t.teamNumber}`.includes(q) ||
        t.members.some(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.regNo.toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q)
        )
    );
  }, [teams, query]);

  const filteredRoster = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.regNo.toLowerCase().includes(q) ||
        s.cgpaDisplay.toLowerCase().includes(q)
    );
  }, [students, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="pressable inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] surface-hairline cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Folders</span>
          </button>
          <div>
            <h1 className="section-title text-xl font-semibold text-[var(--ink)] sm:text-2xl">
              Confirmed Teams Directory
            </h1>
            <p className="text-xs text-[var(--ink-muted)]">
              Verified CSE-A batches synced with Supabase · Team leaders highlighted
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCreateTeam}
          className="pressable inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-semibold text-[var(--surface)] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Select New Team</span>
        </button>
      </div>

      {/* Filter & View Switcher Bar */}
      <div className="surface-card rounded-[20px] p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs.Root value={tab} onValueChange={(v) => setTab(v as 'teams' | 'roster')}>
          <Tabs.List
            aria-label="Directory views"
            className="relative inline-flex gap-1 rounded-xl bg-[var(--surface-muted)] p-1"
          >
            <Tabs.Indicator
              className="absolute inset-y-1 left-0 rounded-lg bg-[var(--surface)] shadow-sm transition-[transform,width] duration-200 ease-[var(--ease-in-out)]"
              style={{
                transform: 'translateX(var(--active-tab-left, 0px))',
                width: 'var(--active-tab-width, 0px)',
              }}
            />
            <Tabs.Tab
              value="teams"
              className="relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap data-[active]:font-semibold data-[active]:text-[var(--ink)] cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Teams (<NumberFlow value={teams.length} />)
              </span>
            </Tabs.Tab>
            <Tabs.Tab
              value="roster"
              className="relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap data-[active]:font-semibold data-[active]:text-[var(--ink)] cursor-pointer"
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Class Roster ({students.length})</span>
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>

        <search className="w-full md:max-w-sm">
          <label htmlFor="directory-search" className="visually-hidden">
            Search confirmed teams or students
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              id="directory-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search team #, name, or register number..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="field-control w-full rounded-xl pl-10 pr-4 text-sm"
            />
          </div>
        </search>
      </div>

      {tab === 'teams' ? (
        filteredTeams.length === 0 ? (
          <div className="surface-card rounded-[22px] p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-muted)] text-[var(--ink-muted)]">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-[var(--ink)]">
              {teams.length === 0 ? 'No Confirmed Teams Yet' : 'No Matching Teams'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--ink-muted)]">
              {teams.length === 0
                ? ENFORCE_DISTINCT_CGPA_GROUPS
                  ? 'Be the first batch to team up! Open Select a Team, choose 2–3 classmates from distinct CGPA groups, assign the leader, and verify via email OTP.'
                  : 'Be the first batch to team up! Open Select a Team, choose any 2–3 classmates, assign the leader, and verify via email OTP.'
                : 'Try searching with a different student name, register number, or team number.'}
            </p>
            {teams.length === 0 && (
              <button
                type="button"
                onClick={onCreateTeam}
                className="pressable mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Form First Team</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredTeams.map((team, index) => {
              const leader = team.members.find((m) => m.isLeader);
              return (
                <article
                  key={team.id}
                  style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
                  className="stagger-card surface-card rounded-[22px] p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center rounded-full bg-[var(--ink)] px-3 py-1 text-xs font-semibold text-[var(--surface)] tabular-nums">
                          Team #{String(team.teamNumber).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-medium text-[var(--ink-muted)]">
                          {team.memberCount} members
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        <span>OTP Verified</span>
                      </span>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {team.members.map((member) => (
                        <div
                          key={member.regNo}
                          className={
                            member.isLeader
                              ? 'rounded-xl bg-blue-500/8 p-3 ring-1 ring-blue-600/20 dark:bg-blue-400/10 dark:ring-blue-400/25'
                              : 'rounded-xl bg-[var(--surface-subtle)] p-3 surface-hairline'
                          }
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-[var(--ink)]">
                                  {member.name}
                                </span>
                                {member.isLeader && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ink)] px-2 py-0.5 text-[10px] font-semibold text-[var(--surface)]">
                                    <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                                    <span>Leader</span>
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-xs text-[var(--ink-muted)] font-mono tabular-nums">
                                {member.regNo}
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <GroupBadge group={member.cgpaGroup} compact />
                              <span className="text-[11px] font-medium text-[var(--ink-secondary)] tabular-nums">
                                CGPA {member.cgpaDisplay}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <footer className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--ink-muted)]">
                    <span>Led by {leader?.name || team.leaderRegNo}</span>
                    <time dateTime={team.createdAt}>
                      {new Date(team.createdAt).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </time>
                  </footer>
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* Accessible Responsive Table (modern-web-guidance: responsive-table) */
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="roster-table-caption"
          className="table-wrapper"
        >
          <table className="roster-table">
            <caption
              id="roster-table-caption"
              className="px-5 py-3.5 text-start text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)] border-b border-[var(--border-subtle)]"
            >
              B.Tech CSE Section A — Complete 63 Student Nominal Roll &amp; Team Status
            </caption>
            <thead>
              <tr className="text-xs font-semibold text-[var(--ink-secondary)]">
                <th scope="col" className="px-4 py-3">
                  Student
                </th>
                <th scope="col" className="px-4 py-3">
                  Register No.
                </th>
                <th scope="col" className="px-4 py-3">
                  CGPA
                </th>
                <th scope="col" className="px-4 py-3">
                  Group
                </th>
                <th scope="col" className="px-4 py-3">
                  College Email
                </th>
                <th scope="col" className="px-4 py-3">
                  Team Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
              {filteredRoster.map((student) => {
                const taken = takenRegNos[student.regNo];
                return (
                  <tr key={student.regNo}>
                    <th scope="row" className="px-4 py-3 text-sm text-[var(--ink)]">
                      <span className="mr-2 text-xs font-normal text-[var(--ink-muted)] tabular-nums">
                        #{student.slNo}
                      </span>
                      {student.name}
                    </th>
                    <td
                      data-label="Register No."
                      className="px-4 py-3 font-mono text-xs text-[var(--ink-secondary)] tabular-nums"
                    >
                      {student.regNo}
                    </td>
                    <td
                      data-label="CGPA"
                      className="px-4 py-3 font-medium text-[var(--ink)] tabular-nums"
                    >
                      {student.cgpaDisplay}
                    </td>
                    <td data-label="Group" className="px-4 py-3">
                      <GroupBadge group={student.cgpaGroup} />
                    </td>
                    <td
                      data-label="Email"
                      className="px-4 py-3 font-mono text-xs text-[var(--ink-muted)]"
                    >
                      {student.email}
                    </td>
                    <td data-label="Team Status" className="px-4 py-3">
                      {taken ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                          {taken.isLeader && <Crown className="h-3 w-3" aria-hidden="true" />}
                          <span>
                            Team #{String(taken.teamNumber).padStart(2, '0')} ·{' '}
                            {taken.isLeader ? 'Leader' : 'Member'}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-muted)]">
                          Available
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
