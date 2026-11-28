import { NextRequest, NextResponse } from 'next/server';
import {
  createSupabaseAdmin,
  formatGroupConstraintError,
  verifySupabaseEmailOtp,
} from '@/lib/supabase/server';
import { ENFORCE_DISTINCT_CGPA_GROUPS } from '@/lib/team-rules';
import type { ActiveOtpSession, CgpaGroup, OtpMemberState } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      verifications?: { regNo: string; otp: string }[];
    };

    const sessionId = body.sessionId?.trim();
    const verifications = Array.isArray(body.verifications) ? body.verifications : [];

    if (!sessionId || verifications.length === 0) {
      return NextResponse.json(
        { error: 'Session ID and at least one OTP code are required.' },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdmin();

    const { data: sessionRow, error: sessionErr } = await supabase
      .from('team_otp_sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (sessionErr || !sessionRow) {
      return NextResponse.json({ error: 'OTP verification session not found.' }, { status: 404 });
    }

    if (sessionRow.status !== 'pending') {
      return NextResponse.json(
        { error: `This verification session is already ${sessionRow.status}.` },
        { status: 400 }
      );
    }

    if (new Date(sessionRow.expires_at).getTime() < Date.now()) {
      await supabase
        .from('team_otp_sessions')
        .update({ status: 'expired' })
        .eq('id', sessionId);
      return NextResponse.json(
        { error: 'This OTP verification session has expired. Please start again.' },
        { status: 410 }
      );
    }

    const { data: memberRows, error: membersErr } = await supabase
      .from('team_otp_verifications')
      .select('*, students(name, cgpa_display)')
      .eq('session_id', sessionId);

    if (membersErr || !memberRows) {
      throw new Error(membersErr?.message || 'Unable to load session members.');
    }

    // Ensure none of the members have joined another team meanwhile
    const regNos = memberRows.map((m) => m.reg_no);
    const { data: takenRows } = await supabase
      .from('team_members')
      .select('reg_no')
      .in('reg_no', regNos);

    if (takenRows && takenRows.length > 0) {
      const takenSet = new Set(takenRows.map((r) => r.reg_no));
      const conflict = memberRows.find((m) => takenSet.has(m.reg_no));
      const conflictName =
        (conflict?.students as { name?: string } | null)?.name || conflict?.reg_no || 'A member';
      return NextResponse.json(
        { error: `${conflictName} has already joined another confirmed team.` },
        { status: 409 }
      );
    }

    const rowByReg = new Map(memberRows.map((r) => [r.reg_no, r]));
    const results: { regNo: string; verified: boolean; error?: string }[] = [];

    for (const item of verifications) {
      const regNo = String(item.regNo || '').trim();
      const otp = String(item.otp || '').trim();
      const row = rowByReg.get(regNo);

      if (!row) {
        results.push({ regNo, verified: false, error: 'Member not found in this session.' });
        continue;
      }

      if (row.verified_at) {
        results.push({ regNo, verified: true });
        continue;
      }

      if (!otp) {
        results.push({ regNo, verified: false, error: 'Enter the OTP sent to this email.' });
        continue;
      }

      const check = await verifySupabaseEmailOtp(row.email, otp);
      if (!check.verified) {
        results.push({
          regNo,
          verified: false,
          error: check.error || 'Incorrect or expired OTP.',
        });
        continue;
      }

      const verifiedAt = new Date().toISOString();
      const { error: updateErr } = await supabase
        .from('team_otp_verifications')
        .update({
          verified_at: verifiedAt,
          supabase_user_id: check.userId || row.supabase_user_id,
        })
        .eq('id', row.id);

      if (updateErr) {
        throw new Error(updateErr.message);
      }

      row.verified_at = verifiedAt;
      results.push({ regNo, verified: true });
    }

    const allVerified = memberRows.every((r) => Boolean(r.verified_at));
    let confirmedTeam: { teamId: string; teamNumber: number } | null = null;

    if (allVerified) {
      const rpcParams = ENFORCE_DISTINCT_CGPA_GROUPS
        ? { p_session_id: sessionId }
        : {
            p_session_id: sessionId,
            p_enforce_distinct_groups: false,
          };

      const { data: rpcData, error: rpcErr } = await supabase.rpc(
        'confirm_team_from_session',
        rpcParams
      );

      if (rpcErr) {
        return NextResponse.json(
          { error: formatGroupConstraintError(rpcErr.message) },
          { status: 409 }
        );
      }

      confirmedTeam = {
        teamId: rpcData.team_id,
        teamNumber: rpcData.team_number,
      };
    }

    const orderedRows = [...memberRows].sort((a, b) => {
      if (a.is_leader !== b.is_leader) return a.is_leader ? -1 : 1;
      return a.cgpa_group - b.cgpa_group;
    });

    const otpLength = Number(sessionRow.otp_length || 6);

    const updatedMembers: OtpMemberState[] = orderedRows.map((r) => {
      const stu = r.students as { name: string; cgpa_display: string } | null;
      return {
        regNo: r.reg_no,
        name: stu?.name || r.reg_no,
        email: r.email,
        cgpaDisplay: stu?.cgpa_display || '',
        cgpaGroup: r.cgpa_group as CgpaGroup,
        isLeader: Boolean(r.is_leader),
        otpSentAt: r.otp_sent_at,
        verifiedAt: r.verified_at,
        otpLength,
      };
    });

    const session: ActiveOtpSession = {
      sessionId: sessionRow.id,
      leaderRegNo: sessionRow.leader_reg_no,
      status: allVerified ? 'confirmed' : sessionRow.status,
      expiresAt: sessionRow.expires_at,
      otpLength,
      members: updatedMembers,
    };

    return NextResponse.json({
      session,
      results,
      allVerified,
      confirmedTeam,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to verify OTP.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
