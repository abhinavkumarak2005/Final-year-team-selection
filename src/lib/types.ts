export type CgpaGroup = 1 | 2 | 3;

export interface Student {
  slNo: number;
  regNo: string;
  name: string;
  cgpa: number | null;
  cgpaDisplay: string;
  cgpaGroup: CgpaGroup;
  email: string;
}

export interface TeamMemberRecord {
  regNo: string;
  name: string;
  cgpa: number | null;
  cgpaDisplay: string;
  cgpaGroup: CgpaGroup;
  email: string;
  isLeader: boolean;
  verifiedAt: string;
}

export interface ConfirmedTeam {
  id: string;
  teamNumber: number;
  leaderRegNo: string;
  memberCount: number;
  createdAt: string;
  members: TeamMemberRecord[];
}

export interface OtpMemberState {
  regNo: string;
  name: string;
  email: string;
  cgpaDisplay: string;
  cgpaGroup: CgpaGroup;
  isLeader: boolean;
  otpSentAt: string | null;
  verifiedAt: string | null;
  otpLength: number;
  deliveryError?: string | null;
}

export interface ActiveOtpSession {
  sessionId: string;
  leaderRegNo: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'expired';
  expiresAt: string;
  otpLength: number;
  members: OtpMemberState[];
}

export interface DashboardBootstrapResponse {
  setupRequired: boolean;
  setupError?: string;
  schemaSql?: string;
  students: Student[];
  teams: ConfirmedTeam[];
  takenRegNos: Record<string, { teamId: string; teamNumber: number; isLeader: boolean }>;
  stats: {
    totalStudents: number;
    teamedStudents: number;
    availableStudents: number;
    totalTeams: number;
    groups: {
      group: CgpaGroup;
      total: number;
      available: number;
      teamed: number;
    }[];
  };
}
