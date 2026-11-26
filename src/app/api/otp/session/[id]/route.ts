import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase/server';
import type { ActiveOtpSession, CgpaGroup, OtpMemberState } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: sessionId } = await context.params;
    const supabase = createSupabaseAdmin();

    const { data: sessionRow, error: sessionErr } = await supabase
      .from('team_otp_sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (sessionErr || !sessionRow) {
      return NextResponse.json({ error: 'Session not found.' }, { status: 404 });
    }

    const { data: memberRows, error: membersErr } = await supabase
      .from('team_otp_verifications')
      .select('*, students(name, cgpa_display)')
      .eq('session_id', sessionId);

    if (membersErr || !memberRows) {
      throw new Error(membersErr?.message || 'Unable to load session members.');
    }

    const orderedRows = [...memberRows].sort((a, b) => {
      if (a.is_leader !== b.is_leader) return a.is_leader ? -1 : 1;
      return a.cgpa_group - b.cgpa_group;
    });

    const otpLength = Number(sessionRow.otp_length || 6);

    const members: OtpMemberState[] = orderedRows.map((r) => {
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
      status: sessionRow.status,
      expiresAt: sessionRow.expires_at,
      otpLength,
      members,
    };

    return NextResponse.json({ session });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch OTP session.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
