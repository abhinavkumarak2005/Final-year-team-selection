'use client';

import { useCallback, useEffect, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { FolderOpen, GraduationCap, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { FolderHub } from '@/components/FolderHub';
import { TeamSelector } from '@/components/TeamSelector';
import { OtpVerificationView } from '@/components/OtpVerificationView';
import { ConfirmedTeamsView } from '@/components/ConfirmedTeamsView';
import { SetupDialog } from '@/components/SetupDialog';
import type { ActiveOtpSession, DashboardBootstrapResponse } from '@/lib/types';

type ActiveView = 'hub' | 'select-team' | 'view-teams';

const OTP_SESSION_STORAGE_KEY = 'ptu_cse_a_active_otp_session_id';

export function TeamDashboard({ initialData }: { initialData: DashboardBootstrapResponse }) {
  const [data, setData] = useState<DashboardBootstrapResponse>(initialData);
  const [view, setView] = useState<ActiveView>('hub');
  const [activeOtpSession, setActiveOtpSession] = useState<ActiveOtpSession | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refreshDashboard = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch('/api/dashboard', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to refresh dashboard.');
      const next = (await res.json()) as DashboardBootstrapResponse;
      setData(next);
    } catch {
      if (!silent) toast.error('Could not sync latest data from Supabase.');
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, []);

  // Restore any in-progress OTP session across refreshes
  useEffect(() => {
    const savedId =
      typeof window !== 'undefined' ? window.sessionStorage.getItem(OTP_SESSION_STORAGE_KEY) : null;
    if (!savedId) return;

    fetch(`/api/otp/session/${savedId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (payload?.session && payload.session.status === 'pending') {
          setActiveOtpSession(payload.session as ActiveOtpSession);
        } else {
          window.sessionStorage.removeItem(OTP_SESSION_STORAGE_KEY);
        }
      })
      .catch(() => {
        window.sessionStorage.removeItem(OTP_SESSION_STORAGE_KEY);
      });
  }, []);

  // Live Supabase Realtime sync across classmates' browsers
  useEffect(() => {
    if (data.setupRequired) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel('ptu-team-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teams' }, () => {
        void refreshDashboard(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_members' }, () => {
        void refreshDashboard(true);
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [data.setupRequired, refreshDashboard]);

  // Update document title for accessibility (MWG accessibility §4)
  useEffect(() => {
    if (view === 'hub') {
      document.title = 'Team Builder | PTU B.Tech CSE-A';
    } else if (view === 'select-team') {
      document.title = activeOtpSession
        ? 'Verify Team OTPs | PTU B.Tech CSE-A'
        : 'Select a Team | PTU B.Tech CSE-A';
    } else {
      document.title = `Confirmed Teams (${data.stats.totalTeams}) | PTU B.Tech CSE-A`;
    }
  }, [view, activeOtpSession, data.stats.totalTeams]);

  const handleSessionStarted = (session: ActiveOtpSession) => {
    setActiveOtpSession(session);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(OTP_SESSION_STORAGE_KEY, session.sessionId);
    }
  };

  const handleSessionUpdate = (next: ActiveOtpSession) => {
    setActiveOtpSession(next);
  };

  const handleTeamConfirmed = async () => {
    setActiveOtpSession(null);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(OTP_SESSION_STORAGE_KEY);
    }
    await refreshDashboard(true);
    setView('view-teams');
  };

  const handleCancelSession = async () => {
    if (activeOtpSession) {
      await fetch('/api/otp/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: activeOtpSession.sessionId }),
      }).catch(() => undefined);
    }
    setActiveOtpSession(null);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(OTP_SESSION_STORAGE_KEY);
    }
    toast.info('Verification session cancelled. You can choose a new team.');
  };

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Floating translucent header matching the frosted card surfaces */}
      <header className="sticky top-3 z-40 px-3 sm:px-6 pointer-events-none">
        <div className="floating-nav pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-[22px] px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={() => setView('hub')}
            className="pressable flex min-w-0 items-center gap-2.5 text-start cursor-pointer"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ink)] text-[var(--surface)] shadow-sm">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold text-[var(--ink)] leading-tight">
                PTU · CSE-A Teams
              </span>
              <span className="hidden sm:block truncate text-[11px] text-[var(--ink-muted)] leading-tight">
                Puducherry Technological University
              </span>
            </div>
          </button>

          <nav aria-label="Primary" className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex items-center gap-3 rounded-full bg-[var(--surface)]/80 px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] surface-hairline tabular-nums">
              <span>
                <strong className="font-semibold text-[var(--ink)]">
                  <NumberFlow value={data.stats.totalTeams} />
                </strong>{' '}
                teams
              </span>
              <span aria-hidden="true" className="text-[var(--ink-muted)]">
                ·
              </span>
              <span>
                <strong className="font-semibold text-[var(--ink)]">
                  <NumberFlow value={data.stats.availableStudents} />
                </strong>{' '}
                / {data.stats.totalStudents} left
              </span>
            </div>

            {view !== 'hub' && (
              <button
                type="button"
                onClick={() => setView('hub')}
                className="pressable inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] surface-hairline whitespace-nowrap cursor-pointer"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Folders</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void refreshDashboard(false)}
              disabled={refreshing}
              aria-label="Sync latest data from Supabase"
              className="pressable inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] surface-hairline whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Sync</span>
            </button>
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-10 sm:px-6 sm:pt-8">
        <SetupDialog
          setupRequired={data.setupRequired}
          setupError={data.setupError}
          schemaSql={data.schemaSql}
          onRefresh={() => refreshDashboard(false)}
        />

        {view === 'hub' && (
          <FolderHub
            stats={data.stats}
            hasActiveOtpSession={Boolean(activeOtpSession)}
            onOpenSelectTeam={() => setView('select-team')}
            onOpenViewTeams={() => setView('view-teams')}
          />
        )}

        {view === 'select-team' &&
          (activeOtpSession ? (
            <OtpVerificationView
              session={activeOtpSession}
              onSessionUpdate={handleSessionUpdate}
              onConfirmed={handleTeamConfirmed}
              onCancelSession={handleCancelSession}
              onBackToFolders={() => setView('hub')}
            />
          ) : (
            <TeamSelector
              students={data.students}
              takenRegNos={data.takenRegNos}
              setupRequired={data.setupRequired}
              onBack={() => setView('hub')}
              onSessionStarted={handleSessionStarted}
            />
          ))}

        {view === 'view-teams' && (
          <ConfirmedTeamsView
            teams={data.teams}
            students={data.students}
            takenRegNos={data.takenRegNos}
            onBack={() => setView('hub')}
            onCreateTeam={() => setView('select-team')}
          />
        )}
      </main>
    </div>
  );
}
