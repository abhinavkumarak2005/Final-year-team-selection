import { CSE_A_STUDENTS } from '@/data/students';
import { loadDashboardData } from '@/lib/dashboard-data';
import { TeamDashboard } from '@/components/TeamDashboard';
import type { DashboardBootstrapResponse } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let initialData: DashboardBootstrapResponse;
  try {
    initialData = await loadDashboardData();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to connect to Supabase.';
    initialData = {
      setupRequired: true,
      setupError: message,
      students: CSE_A_STUDENTS,
      teams: [],
      takenRegNos: {},
      stats: {
        totalStudents: CSE_A_STUDENTS.length,
        teamedStudents: 0,
        availableStudents: CSE_A_STUDENTS.length,
        totalTeams: 0,
        groups: [1, 2, 3].map((group) => {
          const total = CSE_A_STUDENTS.filter((s) => s.cgpaGroup === group).length;
          return { group: group as 1 | 2 | 3, total, available: total, teamed: 0 };
        }),
      },
    };
  }

  return <TeamDashboard initialData={initialData} />;
}
