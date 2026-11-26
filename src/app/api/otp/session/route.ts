import { NextRequest, NextResponse } from 'next/server';
import {
  createSupabaseAdmin,
  ensureStudentsSeeded,
  fetchRosterAndTeams,
  generateSupabaseEmailOtp,
} from '@/lib/supabase/server';
import { createBrevoTransporter, sendTeamConsentOtpEmail } from '@/lib/mailer';
import { ENFORCE_DISTINCT_CGPA_GROUPS, validateTeamSelection } from '@/lib/team-rules';
import type { ActiveOtpSession, OtpMemberState, Student } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      memberRegNos?: string[];
      leaderRegNo?: string;
    };

    const memberRegNos = Array.isArray(body.memberRegNos)
      ? body.memberRegNos.map((r) => String(r).trim()).filter(Boolean)
      : [];
    const leaderRegNo = body.leaderRegNo ? String(body.leaderRegNo).trim() : null;

    const seedResult = await ensureStudentsSeeded();
    if (seedResult.setupRequired) {
      return NextResponse.json({ error: seedResult.setupError }, { status: 503 });
    }

    const { students, takenRegNos } = await fetchRosterAndTeams();
    const studentMap = new Map<string, Student>(students.map((s) => [s.regNo, s]));

    const selectedStudents: Student[] = [];
    for (const regNo of memberRegNos) {
      const found = studentMap.get(regNo);
      if (!found) {
        return NextResponse.json(
          { error: `Unknown register number: ${regNo}` },
          { status: 400 }
        );
      }
      selectedStudents.push(found);
    }

    const validation = validateTeamSelection(
      selectedStudents,
      leaderRegNo,
      takenRegNos,
      ENFORCE_DISTINCT_CGPA_GROUPS
    );
    if (!validation.valid || !leaderRegNo) {
      return NextResponse.json(
        { error: validation.errors[0] || 'Invalid team selection.' },
        { status: 400 }
      );
    }

    const leader = studentMap.get(leaderRegNo)!;
    const supabase = createSupabaseAdmin();

    // Create pending OTP session
    const { data: sessionRow, error: sessionErr } = await supabase
      .from('team_otp_sessions')
      .insert({
        leader_reg_no: leaderRegNo,
        status: 'pending',
      })
      .select('*')
      .single();

    if (sessionErr || !sessionRow) {
      throw new Error(sessionErr?.message || 'Failed to create OTP session.');
    }

    // Order members with leader first, then by CGPA group
    const orderedMembers = [...selectedStudents].sort((a, b) => {
      if (a.regNo === leaderRegNo) return -1;
      if (b.regNo === leaderRegNo) return 1;
      return a.cgpaGroup - b.cgpaGroup;
    });

    const verificationRows = orderedMembers.map((m) => ({
      session_id: sessionRow.id,
      reg_no: m.regNo,
      email: m.email,
      cgpa_group: m.cgpaGroup,
      is_leader: m.regNo === leaderRegNo,
    }));

    const { error: verInsertErr } = await supabase
      .from('team_otp_verifications')
      .insert(verificationRows);

    if (verInsertErr) {
      throw new Error(verInsertErr.message);
    }

    let resolvedOtpLength = 6;
    const memberStates: OtpMemberState[] = [];
    const transporter = createBrevoTransporter(true);

    try {
      for (const member of orderedMembers) {
        let sentAt: string | null = null;
        let deliveryError: string | null = null;
        let userId: string | null = null;

        try {
          const generated = await generateSupabaseEmailOtp(member.email, member);
          resolvedOtpLength = generated.otpLength;
          userId = generated.userId || null;

          const mailResult = await sendTeamConsentOtpEmail({
            recipient: member,
            otp: generated.otp,
            leader,
            proposedMembers: orderedMembers,
            transporter,
          });

          console.info(
            `[OTP Sent] to=${member.email} len=${generated.otpLength} msgId=${mailResult.messageId}`
          );

          sentAt = new Date().toISOString();

          await supabase
            .from('team_otp_verifications')
            .update({
              otp_sent_at: sentAt,
              supabase_user_id: userId,
            })
            .eq('session_id', sessionRow.id)
            .eq('reg_no', member.regNo);

          await supabase
            .from('team_otp_sessions')
            .update({ otp_length: resolvedOtpLength })
            .eq('id', sessionRow.id);
        } catch (err) {
          deliveryError =
            err instanceof Error ? err.message : 'Failed to send OTP email via Brevo.';
          console.error(`[OTP Error] to=${member.email}:`, deliveryError);
        }

        memberStates.push({
          regNo: member.regNo,
          name: member.name,
          email: member.email,
          cgpaDisplay: member.cgpaDisplay,
          cgpaGroup: member.cgpaGroup,
          isLeader: member.regNo === leaderRegNo,
          otpSentAt: sentAt,
          verifiedAt: null,
          otpLength: resolvedOtpLength,
          deliveryError,
        });
      }
    } finally {
      transporter.close();
    }

    const session: ActiveOtpSession = {
      sessionId: sessionRow.id,
      leaderRegNo,
      status: 'pending',
      expiresAt: sessionRow.expires_at,
      otpLength: resolvedOtpLength,
      members: memberStates,
    };

    return NextResponse.json({ session });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to initialize OTP session.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
