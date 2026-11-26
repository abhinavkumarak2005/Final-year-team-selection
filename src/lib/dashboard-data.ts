import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { CSE_A_STUDENTS } from '@/data/students';
import { ensureStudentsSeeded, fetchRosterAndTeams } from '@/lib/supabase/server';
import type { CgpaGroup, DashboardBootstrapResponse, Student } from '@/lib/types';

function buildStats(
  students: Student[],
  takenRegNos: Record<string, { teamId: string; teamNumber: number; isLeader: boolean }>,
  totalTeams: number
) {
  const groups: CgpaGroup[] = [1, 2, 3];
  const groupStats = groups.map((group) => {
    const inGroup = students.filter((s) => s.cgpaGroup === group);
    const teamed = inGroup.filter((s) => Boolean(takenRegNos[s.regNo])).length;
    return {
      group,
      total: inGroup.length,
      teamed,
      available: inGroup.length - teamed,
    };
  });

  const teamedStudents = Object.keys(takenRegNos).length;
  return {
    totalStudents: students.length,
    teamedStudents,
    availableStudents: students.length - teamedStudents,
    totalTeams,
    groups: groupStats,
  };
}

export async function loadDashboardData(): Promise<DashboardBootstrapResponse> {
  const seedResult = await ensureStudentsSeeded();
  if (seedResult.setupRequired) {
    let schemaSql = '';
    try {
      schemaSql = await readFile(path.join(process.cwd(), 'supabase', 'schema.sql'), 'utf8');
    } catch {
      schemaSql = '';
    }

    return {
      setupRequired: true,
      setupError: seedResult.setupError,
      schemaSql,
      students: CSE_A_STUDENTS,
      teams: [],
      takenRegNos: {},
      stats: buildStats(CSE_A_STUDENTS, {}, 0),
    };
  }

  const { students, teams, takenRegNos } = await fetchRosterAndTeams();
  return {
    setupRequired: false,
    students,
    teams,
    takenRegNos,
    stats: buildStats(students, takenRegNos, teams.length),
  };
}
