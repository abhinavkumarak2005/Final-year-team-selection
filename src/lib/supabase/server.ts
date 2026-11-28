import { createClient } from '@supabase/supabase-js';
import type { CgpaGroup, ConfirmedTeam, Student, TeamMemberRecord } from '@/lib/types';
import { CSE_A_STUDENTS } from '@/data/students';

function getEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function createSupabaseAdmin() {
  const url = getEnv('NEXT_PUBLIC_SUPABASE_URL');
  const secretKey = getEnv('SUPABASE_SECRET_KEY');
  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; message?: string };
  return (
    err.code === 'PGRST205' ||
    err.code === '42P01' ||
    Boolean(err.message && /could not find the table|relation .* does not exist/i.test(err.message))
  );
}

export async function ensureStudentsSeeded(): Promise<{
  setupRequired: boolean;
  setupError?: string;
}> {
  const supabase = createSupabaseAdmin();
  const { count, error } = await supabase
    .from('students')
    .select('reg_no', { count: 'exact', head: true });

  if (error) {
    if (isMissingTableError(error)) {
      return {
        setupRequired: true,
        setupError:
          'Supabase database tables are not created yet. Run supabase/schema.sql in your Supabase SQL Editor.',
      };
    }
    throw error;
  }

  if (!count || count < CSE_A_STUDENTS.length) {
    const rows = CSE_A_STUDENTS.map((s) => ({
      reg_no: s.regNo,
      sl_no: s.slNo,
      name: s.name,
      cgpa: s.cgpa,
      cgpa_display: s.cgpaDisplay,
      cgpa_group: s.cgpaGroup,
      email: s.email,
    }));

    const { error: upsertError } = await supabase
      .from('students')
      .upsert(rows, { onConflict: 'reg_no' });

    if (upsertError) {
      if (isMissingTableError(upsertError)) {
        return {
          setupRequired: true,
          setupError:
            'Supabase database tables are not created yet. Run supabase/schema.sql in your Supabase SQL Editor.',
        };
      }
      throw upsertError;
    }
  }

  return { setupRequired: false };
}

export async function fetchRosterAndTeams(): Promise<{
  students: Student[];
  teams: ConfirmedTeam[];
  takenRegNos: Record<string, { teamId: string; teamNumber: number; isLeader: boolean }>;
}> {
  const supabase = createSupabaseAdmin();

  const [studentsRes, teamsRes, membersRes] = await Promise.all([
    supabase.from('students').select('*').order('sl_no', { ascending: true }),
    supabase.from('teams').select('*').order('team_number', { ascending: true }),
    supabase.from('team_members').select('*'),
  ]);

  if (studentsRes.error) throw studentsRes.error;
  if (teamsRes.error) throw teamsRes.error;
  if (membersRes.error) throw membersRes.error;

  const students: Student[] = (studentsRes.data || []).map((row) => ({
    slNo: row.sl_no,
    regNo: row.reg_no,
    name: row.name,
    cgpa: row.cgpa === null ? null : Number(row.cgpa),
    cgpaDisplay: row.cgpa_display,
    cgpaGroup: row.cgpa_group as CgpaGroup,
    email: row.email,
  }));

  const studentByReg = new Map<string, Student>(students.map((s) => [s.regNo, s]));
  const membersByTeam = new Map<string, TeamMemberRecord[]>();
  const takenRegNos: Record<string, { teamId: string; teamNumber: number; isLeader: boolean }> = {};

  const teamNumberById = new Map<string, number>(
    (teamsRes.data || []).map((t) => [t.id, t.team_number])
  );

  for (const m of membersRes.data || []) {
    const stu = studentByReg.get(m.reg_no);
    if (!stu) continue;
    const teamNumber = teamNumberById.get(m.team_id) ?? 0;
    takenRegNos[m.reg_no] = {
      teamId: m.team_id,
      teamNumber,
      isLeader: Boolean(m.is_leader),
    };
    const arr = membersByTeam.get(m.team_id) ?? [];
    arr.push({
      regNo: stu.regNo,
      name: stu.name,
      cgpa: stu.cgpa,
      cgpaDisplay: stu.cgpaDisplay,
      cgpaGroup: stu.cgpaGroup,
      email: stu.email,
      isLeader: Boolean(m.is_leader),
      verifiedAt: m.verified_at,
    });
    membersByTeam.set(m.team_id, arr);
  }

  const teams: ConfirmedTeam[] = (teamsRes.data || [])
    .map((t) => {
      const members = (membersByTeam.get(t.id) ?? []).sort((a, b) => {
        if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
        return a.cgpaGroup - b.cgpaGroup;
      });
      return {
        id: t.id,
        teamNumber: t.team_number,
        leaderRegNo: t.leader_reg_no,
        memberCount: t.member_count,
        createdAt: t.created_at,
        members,
      };
    })
    .filter((t) => t.members.length > 0);

  return { students, teams, takenRegNos };
}

export async function sendSupabaseEmailOtp(
  email: string,
  student: Student
): Promise<void> {
  const url = getEnv('NEXT_PUBLIC_SUPABASE_URL');
  const publishableKey = getEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');

  const response = await fetch(`${url}/auth/v1/otp`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      create_user: true,
      data: {
        reg_no: student.regNo,
        name: student.name,
        cgpa_display: student.cgpaDisplay,
        cgpa_group: student.cgpaGroup,
      },
    }),
    cache: 'no-store',
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(
      payload?.msg ||
        payload?.error_description ||
        payload?.message ||
        'Failed to send OTP via Supabase Auth.'
    );
  }
}

export async function verifySupabaseEmailOtp(
  email: string,
  token: string
): Promise<{ verified: boolean; userId?: string; error?: string }> {
  const url = getEnv('NEXT_PUBLIC_SUPABASE_URL');
  const publishableKey = getEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');

  const response = await fetch(`${url}/auth/v1/verify`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      type: 'email',
      email,
      token: token.trim(),
    }),
    cache: 'no-store',
  });

  const payload = await response.json();
  if (!response.ok) {
    return {
      verified: false,
      error: payload?.msg || payload?.error_description || 'Invalid or expired OTP code.',
    };
  }

  return {
    verified: true,
    userId: payload?.user?.id,
  };
}

/**
 * Translates legacy Supabase CGPA-group constraint/RPC errors into a clear migration instruction.
 */
export function formatGroupConstraintError(message: string): string {
  if (
    /team_otp_verifications_session_id_cgpa_group_key|team_members_team_id_cgpa_group_key|different CGPA groups|confirm_team_from_session/i.test(
      message
    )
  ) {
    return 'Supabase still enforces the old CGPA group rule. Run supabase/waive_group_rule.sql once in Supabase Dashboard → SQL Editor.';
  }
  return message;
}
