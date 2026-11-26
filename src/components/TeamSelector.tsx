'use client';

import { useMemo, useRef, useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { RadioGroup } from '@base-ui/react/radio-group';
import { Radio } from '@base-ui/react/radio';
import { Tooltip } from '@base-ui/react/tooltip';
import {
  ArrowDown,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Info,
  Lock,
  Mail,
  Search,
  Send,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { clsx } from 'clsx';
import { GroupBadge } from '@/components/GroupBadge';
import {
  CGPA_GROUP_META,
  ENFORCE_DISTINCT_CGPA_GROUPS,
  MAX_TEAM_SIZE,
  MIN_TEAM_SIZE,
  validateTeamSelection,
} from '@/lib/team-rules';
import type { ActiveOtpSession, CgpaGroup, Student } from '@/lib/types';

interface TeamSelectorProps {
  students: Student[];
  takenRegNos: Record<string, { teamId: string; teamNumber: number; isLeader: boolean }>;
  setupRequired: boolean;
  onBack: () => void;
  onSessionStarted: (session: ActiveOtpSession) => void;
}

type GroupFilter = 'all' | '1' | '2' | '3';

export function TeamSelector({
  students,
  takenRegNos,
  setupRequired,
  onBack,
  onSessionStarted,
}: TeamSelectorProps) {
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [availableOnly, setAvailableOnly] = useState(true);
  const [selectedRegNos, setSelectedRegNos] = useState<string[]>([]);
  const [leaderRegNo, setLeaderRegNo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mobileRosterOpen, setMobileRosterOpen] = useState(true);

  const draftSectionRef = useRef<HTMLElement | null>(null);
  const draftHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const studentByReg = useMemo(
    () => new Map<string, Student>(students.map((s) => [s.regNo, s])),
    [students]
  );

  const selectedStudents = useMemo(
    () =>
      selectedRegNos
        .map((r) => studentByReg.get(r))
        .filter((s): s is Student => Boolean(s)),
    [selectedRegNos, studentByReg]
  );

  const selectedByGroup = useMemo(() => {
    const map = new Map<CgpaGroup, Student>();
    for (const s of selectedStudents) {
      map.set(s.cgpaGroup, s);
    }
    return map;
  }, [selectedStudents]);

  const validation = useMemo(
    () =>
      validateTeamSelection(
        selectedStudents,
        leaderRegNo,
        takenRegNos,
        ENFORCE_DISTINCT_CGPA_GROUPS
      ),
    [selectedStudents, leaderRegNo, takenRegNos]
  );

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (groupFilter !== 'all' && String(s.cgpaGroup) !== groupFilter) return false;
      const isTaken = Boolean(takenRegNos[s.regNo]);
      if (availableOnly && isTaken) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.regNo.toLowerCase().includes(q) ||
        s.cgpaDisplay.toLowerCase().includes(q)
      );
    });
  }, [students, groupFilter, availableOnly, query, takenRegNos]);

  const focusDraftOnMobile = () => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => {
      draftSectionRef.current?.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
      draftHeadingRef.current?.focus({ preventScroll: true });
    });
  };

  const handleToggleStudent = (student: Student) => {
    const isAlreadySelected = selectedRegNos.includes(student.regNo);
    if (isAlreadySelected) {
      const next = selectedRegNos.filter((r) => r !== student.regNo);
      setSelectedRegNos(next);
      if (leaderRegNo === student.regNo) {
        setLeaderRegNo(null);
      }
      return;
    }

    if (takenRegNos[student.regNo]) {
      toast.info(`${student.name} is already locked into Team #${takenRegNos[student.regNo].teamNumber}.`);
      return;
    }

    if (selectedRegNos.length >= MAX_TEAM_SIZE) {
      toast.warning(`Maximum ${MAX_TEAM_SIZE} members allowed per team.`);
      return;
    }

    if (ENFORCE_DISTINCT_CGPA_GROUPS) {
      const groupOwner = selectedByGroup.get(student.cgpaGroup);
      if (groupOwner) {
        toast.warning(
          `${CGPA_GROUP_META[student.cgpaGroup].label} slot is already taken by ${groupOwner.name}. Choose a classmate from another CGPA group.`
        );
        return;
      }
    }

    const next = [...selectedRegNos, student.regNo];
    setSelectedRegNos(next);

    // On mobile/tablet (< lg), auto-collapse the roster once 3 members are picked so the draft & leader form appear immediately
    if (
      next.length === MAX_TEAM_SIZE &&
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 1023px)').matches
    ) {
      setMobileRosterOpen(false);
      focusDraftOnMobile();
    }
  };

  const handleClearSelection = () => {
    setSelectedRegNos([]);
    setLeaderRegNo(null);
    setMobileRosterOpen(true);
  };

  const handleSendOtps = async (e: React.FormEvent) => {
    e.preventDefault();
    if (setupRequired) {
      toast.error('Please run the Supabase SQL setup first before creating a team.');
      return;
    }
    if (!validation.valid || !leaderRegNo) {
      toast.error(validation.errors[0] || 'Please fix team selection rules first.');
      return;
    }

    setSubmitting(true);
    const loadingId = toast.loading(
      `Sending individual Supabase OTPs to ${selectedStudents.length} members...`
    );

    try {
      const res = await fetch('/api/otp/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberRegNos: selectedRegNos,
          leaderRegNo,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || 'Could not start OTP verification.', { id: loadingId });
        return;
      }

      const session = data.session as ActiveOtpSession;
      const failedCount = session.members.filter((m) => m.deliveryError).length;
      if (failedCount > 0) {
        toast.warning(
          `Session started, but ${failedCount} email(s) failed to deliver. You can retry on the next screen.`,
          { id: loadingId }
        );
      } else {
        toast.success(
          `Sent individual OTPs to all ${session.members.length} @ptuniv.edu.in emails.`,
          {
            id: loadingId,
            description: 'Ask your teammates to check their Spam / Junk folder if not in Inbox.',
          }
        );
      }
      onSessionStarted(session);
    } catch {
      toast.error('Network error while contacting server.', { id: loadingId });
    } finally {
      setSubmitting(false);
    }
  };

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
              Select a Team
            </h1>
            <p className="text-xs text-[var(--ink-muted)]">
              {ENFORCE_DISTINCT_CGPA_GROUPS
                ? 'Step 1 of 2 · Pick 2–3 students from distinct CGPA groups and mark who you are'
                : 'Step 1 of 2 · Group rule waived — pick any 2–3 unassigned students and mark who you are'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Roster Picker (collapsible on mobile once 3 members are selected or toggled) */}
        <section
          aria-labelledby="roster-picker-heading"
          className="surface-card rounded-[22px] p-4 sm:p-5 lg:col-span-7"
        >
          {/* Mobile collapsed bar when roster is hidden */}
          <div className="flex items-center justify-between gap-3 lg:hidden">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--ink)]">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-[var(--ink)]">
                  {mobileRosterOpen
                    ? `CSE-A Class Roster (${filteredStudents.length})`
                    : `${selectedStudents.length}/${MAX_TEAM_SIZE} Selected · Roster Collapsed`}
                </h2>
                {!mobileRosterOpen && (
                  <p className="truncate text-[11px] text-[var(--ink-muted)]">
                    Tap Edit List to change selected classmates
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              aria-expanded={mobileRosterOpen}
              aria-controls="roster-list-panel"
              onClick={() => setMobileRosterOpen((open) => !open)}
              className="pressable inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface-muted)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] cursor-pointer"
            >
              <span>{mobileRosterOpen ? 'Collapse' : 'Edit List'}</span>
              {mobileRosterOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          <div
            id="roster-list-panel"
            className={clsx('flex-col gap-4', mobileRosterOpen ? 'mt-4 flex lg:mt-0' : 'hidden lg:flex')}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2
                id="roster-picker-heading"
                className="hidden lg:block text-sm font-semibold text-[var(--ink)]"
              >
                CSE-A Class Roster ({filteredStudents.length} shown)
              </h2>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--accent)] cursor-pointer"
                />
                <span>Available students only</span>
              </label>

              {selectedStudents.length >= MIN_TEAM_SIZE && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileRosterOpen(false);
                    focusDraftOnMobile();
                  }}
                  className="pressable lg:hidden inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 py-1.5 text-xs font-semibold text-[var(--surface)] cursor-pointer"
                >
                  <span>Go to Draft ({selectedStudents.length})</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Semantic <search> landmark */}
            <search>
              <label htmlFor="student-search" className="visually-hidden">
                Search students by name, register number, or CGPA
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="student-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name or register number (e.g. 2301107036)..."
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="field-control w-full rounded-xl pl-10 pr-4 text-sm"
                />
              </div>
            </search>

            {/* Base UI Tabs for CGPA Group Filter */}
            <Tabs.Root
              value={groupFilter}
              onValueChange={(val) => setGroupFilter(val as GroupFilter)}
            >
              <Tabs.List
                aria-label="Filter by CGPA group"
                className="relative flex flex-wrap gap-1 rounded-xl bg-[var(--surface-muted)] p-1"
              >
                <Tabs.Indicator
                  className="absolute inset-y-1 left-0 rounded-lg bg-[var(--surface)] shadow-sm transition-[transform,width] duration-200 ease-[var(--ease-in-out)]"
                  style={{
                    transform: 'translateX(var(--active-tab-left, 0px))',
                    width: 'var(--active-tab-width, 0px)',
                  }}
                />
                {(
                  [
                    { value: 'all', label: `All (${students.length})` },
                    { value: '1', label: 'Group 1 · > 8.0' },
                    { value: '2', label: 'Group 2 · 7.0–8.0' },
                    { value: '3', label: 'Group 3 · < 7.0' },
                  ] as const
                ).map((tab) => (
                  <Tabs.Tab
                    key={tab.value}
                    value={tab.value}
                    className="relative z-10 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors data-[active]:font-semibold data-[active]:text-[var(--ink)] cursor-pointer"
                  >
                    {tab.label}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </Tabs.Root>

            {/* Student Rows */}
            <div
              className="max-h-[460px] lg:max-h-[540px] space-y-2 overflow-y-auto pr-1"
              style={{ overscrollBehavior: 'contain', scrollbarGutter: 'stable' }}
            >
              {filteredStudents.length === 0 ? (
                <div className="rounded-xl bg-[var(--surface-subtle)] p-8 text-center text-sm text-[var(--ink-muted)]">
                  No students match your current filter.
                </div>
              ) : (
                filteredStudents.map((student) => {
                  const isSelected = selectedRegNos.includes(student.regNo);
                  const takenInfo = takenRegNos[student.regNo];
                  const groupOwner = ENFORCE_DISTINCT_CGPA_GROUPS
                    ? selectedByGroup.get(student.cgpaGroup)
                    : undefined;
                  const groupBlocked = Boolean(groupOwner && !isSelected);
                  const limitReached = selectedRegNos.length >= MAX_TEAM_SIZE && !isSelected;
                  const unavailable = Boolean(takenInfo) || groupBlocked || limitReached;

                  return (
                    <button
                      key={student.regNo}
                      type="button"
                      onClick={() => handleToggleStudent(student)}
                      aria-pressed={isSelected}
                      aria-disabled={unavailable}
                      className={clsx(
                        'pressable student-row-interactive flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-start cursor-pointer',
                        isSelected
                          ? 'bg-blue-500/10 ring-1.5 ring-blue-600/50'
                          : unavailable
                            ? 'bg-[var(--surface-subtle)] opacity-60'
                            : 'bg-[var(--surface-subtle)]'
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-[var(--ink-muted)] tabular-nums">
                            #{student.slNo}
                          </span>
                          <span className="truncate text-sm font-semibold text-[var(--ink)]">
                            {student.name}
                          </span>
                          {isSelected && leaderRegNo === student.regNo && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ink)] px-2 py-0.5 text-[10px] font-semibold text-[var(--surface)]">
                              <Crown className="h-3 w-3" aria-hidden="true" />
                              <span>Leader (You)</span>
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
                          <span className="font-mono tabular-nums">{student.regNo}</span>
                          <span className="font-medium text-[var(--ink-secondary)] tabular-nums">
                            CGPA {student.cgpaDisplay}
                          </span>
                          <GroupBadge group={student.cgpaGroup} compact />
                        </div>
                      </div>

                      <div className="shrink-0">
                        {takenInfo ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)]">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>Team #{takenInfo.teamNumber}</span>
                          </span>
                        ) : isSelected ? (
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white">
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </span>
                        ) : groupBlocked ? (
                          <span className="inline-flex items-center rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)]">
                            Group {student.cgpaGroup} filled
                          </span>
                        ) : limitReached ? (
                          <span className="inline-flex items-center rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)]">
                            3/3 filled
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] surface-hairline">
                            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Add</span>
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </section>

        {/* Right / Bottom: Team Composer & Leader ("Who is Who") */}
        <section
          ref={draftSectionRef}
          aria-labelledby="draft-heading"
          className="surface-card scroll-mt-24 rounded-[22px] p-5 lg:col-span-5 lg:sticky lg:top-24"
        >
          <form onSubmit={handleSendOtps} className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2
                  id="draft-heading"
                  ref={draftHeadingRef}
                  tabIndex={-1}
                  className="text-base font-semibold text-[var(--ink)] focus:outline-none"
                >
                  Your Team Draft ({selectedStudents.length}/{MAX_TEAM_SIZE})
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  {ENFORCE_DISTINCT_CGPA_GROUPS
                    ? `Min ${MIN_TEAM_SIZE}, max ${MAX_TEAM_SIZE} · 1 member max per CGPA group`
                    : `Min ${MIN_TEAM_SIZE}, max ${MAX_TEAM_SIZE} · Any CGPA group mix allowed`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {!mobileRosterOpen && (
                  <button
                    type="button"
                    onClick={() => setMobileRosterOpen(true)}
                    className="pressable lg:hidden inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--ink)] whitespace-nowrap cursor-pointer"
                  >
                    <UserPlus className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{selectedStudents.length < MAX_TEAM_SIZE ? 'Add' : 'Edit List'}</span>
                  </button>
                )}
                {selectedStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    className="pressable rounded-full px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Member Slots (CGPA-group slots when strict, open slots when waived) */}
            <div className="space-y-2.5">
              {ENFORCE_DISTINCT_CGPA_GROUPS
                ? ([1, 2, 3] as CgpaGroup[]).map((group) => {
                    const member = selectedByGroup.get(group);
                    const meta = CGPA_GROUP_META[group];
                    return (
                      <div
                        key={group}
                        className={clsx(
                          'rounded-2xl p-3.5 transition-colors',
                          member
                            ? 'bg-[var(--surface-subtle)] surface-hairline'
                            : 'border border-dashed border-[var(--border-input)] bg-transparent'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <GroupBadge group={group} />
                          {!member && (
                            <span className="text-[11px] text-[var(--ink-muted)]">
                              {meta.ruleText} · Empty slot
                            </span>
                          )}
                        </div>

                        {member ? (
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-[var(--ink)]">
                                {member.name}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[var(--ink-muted)] tabular-nums">
                                <span className="font-mono">{member.regNo}</span>
                                <span>·</span>
                                <span>CGPA {member.cgpaDisplay}</span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleStudent(member)}
                              aria-label={`Remove ${member.name} from draft`}
                              className="pressable rounded-full p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                : [0, 1, 2].map((slotIdx) => {
                    const member = selectedStudents[slotIdx];
                    return (
                      <div
                        key={slotIdx}
                        className={clsx(
                          'rounded-2xl p-3.5 transition-colors',
                          member
                            ? 'bg-[var(--surface-subtle)] surface-hairline'
                            : 'border border-dashed border-[var(--border-input)] bg-transparent'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          {member ? (
                            <GroupBadge group={member.cgpaGroup} />
                          ) : (
                            <span className="text-xs font-medium text-[var(--ink-muted)]">
                              Slot {slotIdx + 1}
                            </span>
                          )}
                          {!member && (
                            <span className="text-[11px] text-[var(--ink-muted)]">
                              {slotIdx === 2 ? 'Optional 3rd member' : 'Required member'}
                            </span>
                          )}
                        </div>

                        {member ? (
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-[var(--ink)]">
                                {member.name}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[var(--ink-muted)] tabular-nums">
                                <span className="font-mono">{member.regNo}</span>
                                <span>·</span>
                                <span>CGPA {member.cgpaDisplay}</span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleStudent(member)}
                              aria-label={`Remove ${member.name} from draft`}
                              className="pressable rounded-full p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
            </div>

            {/* Who is Who: Leader Selection (Base UI RadioGroup) */}
            <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 surface-hairline">
              <div className="flex items-center justify-between gap-2">
                <span
                  id="leader-radio-label"
                  className="text-xs font-semibold uppercase tracking-wider text-[var(--ink)]"
                >
                  Who are you in this team? (Team Leader)
                </span>
                <Tooltip.Root>
                  <Tooltip.Trigger
                    aria-label="About Team Leader selection"
                    className="rounded-full p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Positioner sideOffset={6}>
                      <Tooltip.Popup className="ui-tooltip z-50 max-w-xs rounded-xl bg-[var(--ink)] px-3 py-2 text-xs text-[var(--surface)]">
                        Identify which selected student is submitting this batch. That student is
                        recorded as the Team Leader in Confirmed Teams.
                      </Tooltip.Popup>
                    </Tooltip.Positioner>
                  </Tooltip.Portal>
                </Tooltip.Root>
              </div>

              {selectedStudents.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--ink-muted)]">
                  Select 2 or 3 members from the roster first, then select your own name here.
                </p>
              ) : (
                <RadioGroup
                  aria-labelledby="leader-radio-label"
                  value={leaderRegNo ?? ''}
                  onValueChange={(val) => setLeaderRegNo(String(val))}
                  className="mt-3 space-y-2"
                >
                  {selectedStudents.map((member) => {
                    const isLeader = leaderRegNo === member.regNo;
                    return (
                      <label
                        key={member.regNo}
                        className={clsx(
                          'pressable flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm cursor-pointer transition-colors',
                          isLeader
                            ? 'bg-[var(--surface)] ring-1.5 ring-[var(--ink)] shadow-sm'
                            : 'bg-[var(--surface)]/60 hover:bg-[var(--surface)] surface-hairline'
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Radio.Root
                            value={member.regNo}
                            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--border-input)] bg-[var(--surface)] data-[checked]:border-[var(--ink)] data-[checked]:bg-[var(--ink)]"
                          >
                            <Radio.Indicator className="h-1.5 w-1.5 rounded-full bg-[var(--surface)]" />
                          </Radio.Root>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-[var(--ink)]">
                              {member.name}
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)] font-mono">
                              {member.email}
                            </div>
                          </div>
                        </div>

                        {isLeader ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--ink)] px-2 py-0.5 text-[10px] font-semibold text-[var(--surface)]">
                            <Crown className="h-3 w-3" aria-hidden="true" />
                            <span>That&apos;s Me · Leader</span>
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                            Member
                          </span>
                        )}
                      </label>
                    );
                  })}
                </RadioGroup>
              )}
            </div>

            {/* Live Rule Checklist */}
            <ul className="space-y-1.5 text-xs">
              <li
                className={clsx(
                  'flex items-center gap-2',
                  validation.hasValidSize ? 'text-[var(--success)]' : 'text-[var(--ink-muted)]'
                )}
              >
                <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Team size: {selectedStudents.length} selected (min {MIN_TEAM_SIZE}, max{' '}
                  {MAX_TEAM_SIZE})
                </span>
              </li>
              <li
                className={clsx(
                  'flex items-center gap-2',
                  !ENFORCE_DISTINCT_CGPA_GROUPS ||
                    (selectedStudents.length > 0 && validation.hasDistinctGroups)
                    ? 'text-[var(--success)]'
                    : 'text-[var(--ink-muted)]'
                )}
              >
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {ENFORCE_DISTINCT_CGPA_GROUPS
                    ? 'Distinct CGPA groups across all selected members'
                    : 'CGPA group rule waived — any group combination allowed'}
                </span>
              </li>
              <li
                className={clsx(
                  'flex items-center gap-2',
                  validation.hasLeader ? 'text-[var(--success)]' : 'text-[var(--ink-muted)]'
                )}
              >
                <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {validation.hasLeader
                    ? `Leader assigned: ${studentByReg.get(leaderRegNo!)?.name}`
                    : 'Assign who you are (Team Leader)'}
                </span>
              </li>
            </ul>

            <button
              type="submit"
              disabled={submitting || !validation.valid || setupRequired}
              className="pressable flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-ink)] shadow-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? (
                <>
                  <Mail className="h-4 w-4 animate-pulse" aria-hidden="true" />
                  <span>Sending OTPs via Supabase...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Send OTPs to All {selectedStudents.length || ''} Members</span>
                </>
              )}
            </button>

            <p className="text-center text-[11px] text-[var(--ink-muted)]">
              Note: OTP emails to <span className="font-mono">@ptuniv.edu.in</span> often arrive in{' '}
              <strong className="font-medium text-[var(--ink-secondary)]">Spam / Junk</strong> — tell
              teammates to check Spam.
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
