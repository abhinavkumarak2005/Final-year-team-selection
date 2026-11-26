'use client';

import { useEffect, useState } from 'react';
import { OTPInput, REGEXP_ONLY_DIGITS } from 'input-otp';
import { AlertDialog } from '@base-ui/react/alert-dialog';
import NumberFlow from '@number-flow/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Crown,
  Mail,
  RefreshCw,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import { toast } from 'sonner';
import { clsx } from 'clsx';
import { GroupBadge } from '@/components/GroupBadge';
import type { ActiveOtpSession, OtpMemberState } from '@/lib/types';

interface OtpVerificationViewProps {
  session: ActiveOtpSession;
  onSessionUpdate: (next: ActiveOtpSession) => void;
  onConfirmed: (teamNumber: number) => Promise<void>;
  onCancelSession: () => Promise<void>;
  onBackToFolders: () => void;
}

export function OtpVerificationView({
  session,
  onSessionUpdate,
  onConfirmed,
  onCancelSession,
  onBackToFolders,
}: OtpVerificationViewProps) {
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [memberErrors, setMemberErrors] = useState<Record<string, string>>({});
  const [verifyingReg, setVerifyingReg] = useState<string | null>(null);
  const [verifyingAll, setVerifyingAll] = useState(false);
  const [resendingReg, setResendingReg] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const verifiedCount = session.members.filter((m) => Boolean(m.verifiedAt)).length;
  const totalCount = session.members.length;
  const remainingMs = Math.max(0, new Date(session.expiresAt).getTime() - nowMs);
  const remainingMin = Math.floor(remainingMs / 60000);
  const remainingSec = Math.floor((remainingMs % 60000) / 1000);

  const handleVerifySubset = async (
    entries: { regNo: string; otp: string }[],
    singleRegNo?: string
  ) => {
    if (singleRegNo) setVerifyingReg(singleRegNo);
    else setVerifyingAll(true);

    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session.sessionId,
          verifications: entries,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || 'OTP verification failed.');
        return;
      }

      const nextErrors = { ...memberErrors };
      for (const r of (data.results || []) as {
        regNo: string;
        verified: boolean;
        error?: string;
      }[]) {
        if (r.verified) {
          delete nextErrors[r.regNo];
        } else if (r.error) {
          nextErrors[r.regNo] = r.error;
        }
      }
      setMemberErrors(nextErrors);

      if (data.session) {
        onSessionUpdate(data.session as ActiveOtpSession);
      }

      if (data.allVerified && data.confirmedTeam) {
        toast.success(`Team #${data.confirmedTeam.teamNumber} verified and locked in Supabase!`);
        await onConfirmed(data.confirmedTeam.teamNumber);
        return;
      }

      const newlyVerified = (data.results || []).filter(
        (r: { verified: boolean }) => r.verified
      ).length;
      const failed = (data.results || []).filter(
        (r: { verified: boolean }) => !r.verified
      ).length;

      if (newlyVerified > 0 && failed === 0) {
        toast.success(
          singleRegNo
            ? 'Member OTP verified! Verify remaining teammate(s) to confirm.'
            : `${newlyVerified} member OTP(s) verified.`
        );
      } else if (failed > 0) {
        toast.error('Check the highlighted OTP code(s) and try again.');
      }
    } catch {
      toast.error('Network error while verifying OTP.');
    } finally {
      setVerifyingReg(null);
      setVerifyingAll(false);
    }
  };

  const handleVerifySingle = (member: OtpMemberState) => {
    const code = (codes[member.regNo] || '').trim();
    if (code.length < session.otpLength) {
      setMemberErrors((prev) => ({
        ...prev,
        [member.regNo]: `Enter all ${session.otpLength} digits from ${member.email}.`,
      }));
      return;
    }
    void handleVerifySubset([{ regNo: member.regNo, otp: code }], member.regNo);
  };

  const handleVerifyAll = (e: React.FormEvent) => {
    e.preventDefault();
    const pending = session.members.filter((m) => !m.verifiedAt);
    const completeEntries = pending.filter(
      (m) => (codes[m.regNo] || '').trim().length === session.otpLength
    );

    if (completeEntries.length === 0) {
      const nextErr: Record<string, string> = { ...memberErrors };
      for (const m of pending) {
        nextErr[m.regNo] = `Enter all ${session.otpLength} digits sent to ${m.email}.`;
      }
      setMemberErrors(nextErr);
      toast.error(`Enter the ${session.otpLength}-digit OTP for at least one member to verify.`);
      return;
    }

    void handleVerifySubset(
      completeEntries.map((m) => ({ regNo: m.regNo, otp: (codes[m.regNo] || '').trim() }))
    );
  };

  const handleResend = async (member: OtpMemberState) => {
    setResendingReg(member.regNo);
    try {
      const res = await fetch('/api/otp/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session.sessionId,
          regNo: member.regNo,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || `Could not resend OTP to ${member.email}.`);
        return;
      }

      onSessionUpdate({
        ...session,
        otpLength: data.otpLength || session.otpLength,
        members: session.members.map((m) =>
          m.regNo === member.regNo
            ? { ...m, otpSentAt: data.otpSentAt, deliveryError: null }
            : m
        ),
      });
      toast.success(`Fresh OTP sent to ${member.email} via Supabase.`);
    } catch {
      toast.error('Network error while resending OTP.');
    } finally {
      setResendingReg(null);
    }
  };

  const leader = session.members.find((m) => m.isLeader);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToFolders}
            className="pressable inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] surface-hairline cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Folders</span>
          </button>
          <div>
            <h1 className="section-title text-xl font-semibold text-[var(--ink)] sm:text-2xl">
              Verify All Member OTPs
            </h1>
            <p className="text-xs text-[var(--ink-muted)]">
              Step 2 of 2 · Every teammate must confirm using the Supabase code sent to their PTU
              email
            </p>
          </div>
        </div>

        <AlertDialog.Root open={cancelOpen} onOpenChange={setCancelOpen}>
          <AlertDialog.Trigger className="pressable rounded-full bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--danger)] surface-hairline cursor-pointer">
            Cancel &amp; Pick Again
          </AlertDialog.Trigger>
          <AlertDialog.Portal>
            <AlertDialog.Backdrop className="ui-backdrop fixed inset-0 z-50" />
            <AlertDialog.Popup className="ui-modal fixed left-1/2 top-1/2 z-50 w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-[22px] p-6">
              <AlertDialog.Title render={<h1 />} className="text-lg font-semibold text-[var(--ink)]">
                Cancel this verification session?
              </AlertDialog.Title>
              <AlertDialog.Description className="mt-2 text-sm text-[var(--ink-secondary)]">
                Any already-verified OTPs in this draft will be discarded and no team will be
                created.
              </AlertDialog.Description>
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <AlertDialog.Close className="pressable rounded-full bg-[var(--surface-muted)] px-4 py-2 text-xs font-semibold text-[var(--ink)] cursor-pointer">
                  Keep Verifying
                </AlertDialog.Close>
                <button
                  type="button"
                  onClick={async () => {
                    setCancelOpen(false);
                    await onCancelSession();
                  }}
                  className="pressable rounded-full bg-[var(--danger)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Cancel Session
                </button>
              </div>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      </div>

      {/* Progress & Timer Banner */}
      <section className="surface-card rounded-[20px] p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-3 py-1 text-xs font-semibold text-[var(--surface)]">
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Leader: {leader?.name}</span>
              </span>
              <span className="text-xs font-medium text-[var(--ink-muted)] font-mono">
                {leader?.regNo}
              </span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              Once all {totalCount} members enter their individual {session.otpLength}-digit email
              OTPs, the team locks permanently into Supabase.
            </p>
            <div
              role="note"
              className="inline-flex items-start gap-2 rounded-xl bg-amber-500/12 px-3 py-2 text-xs text-amber-900 ring-1 ring-inset ring-amber-600/25"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <span>
                <strong>Check your Spam / Junk folder:</strong> OTP emails to{' '}
                <span className="font-mono">@ptuniv.edu.in</span> commonly land in Spam instead of
                the primary Inbox.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2 surface-hairline text-center">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">Verified</div>
              <div className="text-base font-semibold text-[var(--ink)] tabular-nums">
                <NumberFlow value={verifiedCount} /> / {totalCount}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2 surface-hairline text-center">
              <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-[var(--ink-muted)]">
                <Timer className="h-3 w-3" aria-hidden="true" />
                <span>Expires in</span>
              </div>
              <div className="text-base font-semibold text-[var(--ink)] font-mono tabular-nums">
                {String(remainingMin).padStart(2, '0')}:{String(remainingSec).padStart(2, '0')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Member OTP Cards */}
      <form onSubmit={handleVerifyAll} className="space-y-4">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {session.members.map((member) => {
            const isVerified = Boolean(member.verifiedAt);
            const codeValue = codes[member.regNo] || '';
            const errorMsg = memberErrors[member.regNo];
            const sentAgeSec = member.otpSentAt
              ? Math.floor((nowMs - new Date(member.otpSentAt).getTime()) / 1000)
              : 999;
            const cooldownLeft = Math.max(0, 60 - sentAgeSec);
            const inputId = `otp-${member.regNo}`;
            const hintId = `otp-hint-${member.regNo}`;
            const errId = `otp-err-${member.regNo}`;

            return (
              <div
                key={member.regNo}
                className={clsx(
                  'surface-card flex flex-col justify-between rounded-[22px] p-5 transition-colors',
                  isVerified && 'ring-1.5 ring-emerald-600/40 dark:ring-emerald-400/40'
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <GroupBadge group={member.cgpaGroup} compact />
                        {member.isLeader && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ink)] px-2 py-0.5 text-[10px] font-semibold text-[var(--surface)]">
                            <Crown className="h-3 w-3" aria-hidden="true" />
                            <span>Leader</span>
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2.5 text-base font-semibold text-[var(--ink)]">
                        {member.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--ink-muted)] font-mono tabular-nums">
                        {member.regNo} · CGPA {member.cgpaDisplay}
                      </p>
                    </div>

                    {isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-700 dark:bg-blue-400/15 dark:text-blue-300">
                        <Mail className="h-3 w-3" aria-hidden="true" />
                        <span>Pending</span>
                      </span>
                    )}
                  </div>

                  <div className="mt-3 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--ink-secondary)] font-mono truncate surface-hairline">
                    {member.email}
                  </div>

                  {member.deliveryError && !isVerified && (
                    <div
                      role="alert"
                      className="mt-3 flex items-start gap-2 rounded-xl bg-red-500/10 p-2.5 text-xs text-[var(--danger)]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Delivery error: {member.deliveryError}</span>
                    </div>
                  )}

                  {!isVerified && (
                    <div className="mt-4">
                      <label
                        htmlFor={inputId}
                        className="block text-xs font-semibold text-[var(--ink)]"
                      >
                        {session.otpLength}-Digit Email OTP
                      </label>
                      {/* Hint placed ABOVE input so mobile keyboards/autofill don't cover it */}
                      <p id={hintId} className="mt-0.5 mb-2 text-[11px] text-[var(--ink-muted)]">
                        Look in your <strong>Spam / Junk folder</strong> if not in Inbox. Paste or
                        type the {session.otpLength}-digit code.
                      </p>

                      <OTPInput
                        id={inputId}
                        maxLength={session.otpLength}
                        pattern={REGEXP_ONLY_DIGITS}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        aria-describedby={errorMsg ? `${hintId} ${errId}` : hintId}
                        aria-invalid={errorMsg ? 'true' : 'false'}
                        value={codeValue}
                        onChange={(val) => {
                          setCodes((prev) => ({ ...prev, [member.regNo]: val }));
                          if (memberErrors[member.regNo]) {
                            setMemberErrors((prev) => {
                              const copy = { ...prev };
                              delete copy[member.regNo];
                              return copy;
                            });
                          }
                        }}
                        containerClassName="group flex items-center gap-1.5"
                        render={({ slots }) => (
                          <div className="flex w-full items-center justify-between gap-1">
                            {slots.map((slot, idx) => (
                              <div
                                key={idx}
                                className={clsx(
                                  'relative flex h-11 flex-1 items-center justify-center rounded-lg border text-base font-semibold font-mono tabular-nums transition-colors',
                                  slot.isActive
                                    ? 'border-[var(--accent)] bg-[var(--surface)] ring-2 ring-[var(--accent)]/20'
                                    : errorMsg
                                      ? 'border-[var(--danger)] bg-[var(--surface)]'
                                      : 'border-[var(--border-input)] bg-[var(--surface-subtle)]'
                                )}
                              >
                                {slot.char ?? (
                                  <span className="text-[var(--ink-muted)]/35">·</span>
                                )}
                                {slot.hasFakeCaret && (
                                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                    <div className="h-5 w-0.5 animate-pulse bg-[var(--accent)]" />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      />

                      {errorMsg && (
                        <p id={errId} className="mt-2 flex items-center gap-1 text-xs text-[var(--danger)]">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{errorMsg}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
                  {isVerified ? (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      Consent confirmed via Supabase Auth
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleResend(member)}
                        disabled={resendingReg === member.regNo || cooldownLeft > 0}
                        className="pressable inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={clsx(
                            'h-3 w-3',
                            resendingReg === member.regNo && 'animate-spin'
                          )}
                          aria-hidden="true"
                        />
                        <span>
                          {cooldownLeft > 0 ? `Resend (${cooldownLeft}s)` : 'Resend OTP'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleVerifySingle(member)}
                        disabled={verifyingReg === member.regNo || verifyingAll}
                        className="pressable inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 py-1.5 text-xs font-semibold text-[var(--surface)] cursor-pointer disabled:opacity-50"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {verifyingReg === member.regNo ? 'Checking...' : 'Verify Member'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Verify All CTA */}
        {verifiedCount < totalCount && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={verifyingAll || verifyingReg !== null}
              className="pressable inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--accent-ink)] shadow-sm cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {verifyingAll
                  ? 'Verifying & Locking Team...'
                  : `Verify All Remaining OTPs (${totalCount - verifiedCount}) & Lock Team`}
              </span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
