import type { CgpaGroup, Student } from '@/lib/types';

export const MIN_TEAM_SIZE = 2;
export const MAX_TEAM_SIZE = 3;

/**
 * CGPA Group Diversity Rule Switch
 * --------------------------------
 * - Set to `true` (default): Every member in a batch must come from a different CGPA group.
 * - Set to `false` at the end of team formation to waive the group rule so remaining students
 *   can form 2–3 member teams from any CGPA group (including all 3 from the same group).
 *
 * You can also override this at runtime without rebuilding via `NEXT_PUBLIC_WAIVE_GROUP_RULE=true`.
 */
export const ENFORCE_DISTINCT_CGPA_GROUPS =
  process.env.NEXT_PUBLIC_WAIVE_GROUP_RULE === 'true' ? false : true;

export interface GroupMeta {
  group: CgpaGroup;
  label: string;
  shortLabel: string;
  ruleText: string;
  description: string;
}

export const CGPA_GROUP_META: Record<CgpaGroup, GroupMeta> = {
  1: {
    group: 1,
    label: 'Group 1',
    shortLabel: 'G1 · > 8.0',
    ruleText: 'CGPA above 8.0',
    description: 'High academic tier (> 8.000)',
  },
  2: {
    group: 2,
    label: 'Group 2',
    shortLabel: 'G2 · 7.0–8.0',
    ruleText: 'CGPA between 7.0 & 8.0',
    description: 'Middle academic tier (7.000 – 8.000)',
  },
  3: {
    group: 3,
    label: 'Group 3',
    shortLabel: 'G3 · < 7.0',
    ruleText: 'CGPA below 7.0',
    description: 'Foundation tier (< 7.000 / NIL)',
  },
};

export interface TeamValidationResult {
  valid: boolean;
  errors: string[];
  hasValidSize: boolean;
  hasDistinctGroups: boolean;
  hasLeader: boolean;
  enforceDistinctGroups: boolean;
  usedGroups: CgpaGroup[];
}

export function validateTeamSelection(
  selectedStudents: Student[],
  leaderRegNo: string | null,
  takenRegNos?: Record<string, unknown>,
  enforceDistinctGroups: boolean = ENFORCE_DISTINCT_CGPA_GROUPS
): TeamValidationResult {
  const errors: string[] = [];
  const hasValidSize =
    selectedStudents.length >= MIN_TEAM_SIZE && selectedStudents.length <= MAX_TEAM_SIZE;

  if (selectedStudents.length < MIN_TEAM_SIZE) {
    errors.push(`Select at least ${MIN_TEAM_SIZE} students (currently ${selectedStudents.length}).`);
  }
  if (selectedStudents.length > MAX_TEAM_SIZE) {
    errors.push(`A batch can have at most ${MAX_TEAM_SIZE} students.`);
  }

  const seenRegNos = new Set<string>();
  const seenGroups = new Set<CgpaGroup>();
  let hasDistinctGroups = true;

  for (const s of selectedStudents) {
    if (seenRegNos.has(s.regNo)) {
      errors.push(`${s.name} is selected more than once.`);
    }
    seenRegNos.add(s.regNo);

    if (takenRegNos && takenRegNos[s.regNo]) {
      errors.push(`${s.name} (${s.regNo}) is already in a confirmed team.`);
    }

    if (seenGroups.has(s.cgpaGroup)) {
      hasDistinctGroups = false;
      if (enforceDistinctGroups) {
        errors.push(
          `Multiple members belong to ${CGPA_GROUP_META[s.cgpaGroup].label} (${CGPA_GROUP_META[s.cgpaGroup].ruleText}). Every member must be from a different group.`
        );
      }
    }
    seenGroups.add(s.cgpaGroup);
  }

  const hasLeader = Boolean(
    leaderRegNo && selectedStudents.some((s) => s.regNo === leaderRegNo)
  );
  if (selectedStudents.length > 0 && !hasLeader) {
    errors.push('Identify who you are (select the Team Leader among your chosen members).');
  }

  const groupRequirementMet = !enforceDistinctGroups || hasDistinctGroups;

  return {
    valid: errors.length === 0 && hasValidSize && groupRequirementMet && hasLeader,
    errors,
    hasValidSize,
    hasDistinctGroups,
    hasLeader,
    enforceDistinctGroups,
    usedGroups: Array.from(seenGroups).sort() as CgpaGroup[],
  };
}

export function getStudentEmail(regNo: string): string {
  return `${regNo.trim()}@ptuniv.edu.in`;
}
