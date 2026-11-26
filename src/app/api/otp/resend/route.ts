import { NextRequest, NextResponse } from 'next/server';
import {
  createSupabaseAdmin,
  sendSupabaseEmailOtp,
} from '@/lib/supabase/server';
import type { CgpaGroup, Student } from '@/lib/types';

export const dynamic = 'force-dynamic';

// Supabase Auth enforces a 60s cooldown between OTP sends to the same email
const RESEND_COOLDOWN_MS = 60_000;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      regNo?: string;
    };

    const sessionId = body.sessionId?.trim();
    const regNo = body.regNo?.trim();

    if (!sessionId || !regNo) {
      return NextResponse.json(
        { error: 'Session ID and register number are required.' },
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
      return NextResponse.json({ error: 'OTP session not found.' }, { status: 404 });
    }

    if (sessionRow.status !== 'pending') {
      return NextResponse.json(
        { error: `Cannot resend because session is ${sessionRow.status}.` },
        { status: 400 }
      );
    }

    if (new Date(sessionRow.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ error: 'OTP session has expired.' }, { status: 410 });
    }

    const { data: memberRows, error: membersErr } = await supabase
      .from('team_otp_verifications')
      .select('*, students(*)')
      .eq('session_id', sessionId);

    if (membersErr || !memberRows) {
      throw new Error(membersErr?.message || 'Unable to load session members.');
    }

    const targetRow = memberRows.find((m) => m.reg_no === regNo);
    if (!targetRow) {
      return NextResponse.json({ error: 'Member not part of this session.' }, { status: 404 });
    }

    if (targetRow.verified_at) {
      return NextResponse.json({ error: 'This member is already verified.' }, { status: 400 });
    }

    if (targetRow.otp_sent_at) {
      const elapsed = Date.now() - new Date(targetRow.otp_sent_at).getTime();
      if (elapsed < RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
        return NextResponse.json(
          { error: `Please wait ${waitSec}s before resending OTP to ${regNo}.` },
          { status: 429 }
        );
      }
    }

    const s = targetRow.students as {
      sl_no: number;
      reg_no: string;
      name: string;
      cgpa: number | null;
      cgpa_display: string;
      cgpa_group: number;
      email: string;
    };

    const recipient: Student = {
      slNo: s.sl_no,
      regNo: s.reg_no,
      name: s.name,
      cgpa: s.cgpa === null ? null : Number(s.cgpa),
      cgpaDisplay: s.cgpa_display,
      cgpaGroup: s.cgpa_group as CgpaGroup,
      email: s.email,
    };

    await sendSupabaseEmailOtp(recipient.email, recipient);

    const sentAt = new Date().toISOString();
    await supabase
      .from('team_otp_verifications')
      .update({ otp_sent_at: sentAt })
      .eq('id', targetRow.id);

    return NextResponse.json({
      regNo,
      otpSentAt: sentAt,
      otpLength: Number(sessionRow.otp_length || 6),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to resend OTP.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
