-- Run this once in Supabase SQL Editor ONLY when you are ready at the end
-- to waive the distinct CGPA group rule (after setting ENFORCE_DISTINCT_CGPA_GROUPS = false in src/lib/team-rules.ts).
-- Safe to run on an active database: preserves all existing teams and students.

alter table public.team_members
  drop constraint if exists team_members_team_id_cgpa_group_key;

alter table public.team_otp_verifications
  drop constraint if exists team_otp_verifications_session_id_cgpa_group_key;

drop function if exists public.confirm_team_from_session(uuid);

create or replace function public.confirm_team_from_session(
  p_session_id uuid,
  p_enforce_distinct_groups boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.team_otp_sessions%rowtype;
  v_member_count integer;
  v_group_count integer;
  v_leader_count integer;
  v_unverified_count integer;
  v_conflict_name text;
  v_team_id uuid;
  v_team_number integer;
begin
  select *
  into v_session
  from public.team_otp_sessions
  where id = p_session_id
  for update;

  if not found then
    raise exception 'OTP verification session not found.';
  end if;

  if v_session.status = 'confirmed' and v_session.confirmed_team_id is not null then
    select id, team_number into v_team_id, v_team_number
    from public.teams
    where id = v_session.confirmed_team_id;

    return jsonb_build_object(
      'team_id', v_team_id,
      'team_number', v_team_number
    );
  end if;

  if v_session.status <> 'pending' then
    raise exception 'This OTP verification session is %.', v_session.status;
  end if;

  if v_session.expires_at < now() then
    update public.team_otp_sessions
    set status = 'expired'
    where id = p_session_id;
    raise exception 'This OTP verification session has expired. Please start again.';
  end if;

  select
    count(*),
    count(distinct cgpa_group),
    count(*) filter (where is_leader),
    count(*) filter (where verified_at is null)
  into v_member_count, v_group_count, v_leader_count, v_unverified_count
  from public.team_otp_verifications
  where session_id = p_session_id;

  if v_member_count < 2 or v_member_count > 3 then
    raise exception 'A team must have between 2 and 3 members.';
  end if;

  if p_enforce_distinct_groups and v_group_count <> v_member_count then
    raise exception 'All team members must belong to different CGPA groups.';
  end if;

  if v_leader_count <> 1 then
    raise exception 'Exactly one team member must be designated as the team leader.';
  end if;

  if v_unverified_count > 0 then
    raise exception 'All team members must verify their email OTP before confirming.';
  end if;

  select s.name || ' (' || s.reg_no || ')'
  into v_conflict_name
  from public.team_otp_verifications v
  join public.team_members tm on tm.reg_no = v.reg_no
  join public.students s on s.reg_no = v.reg_no
  where v.session_id = p_session_id
  limit 1;

  if v_conflict_name is not null then
    raise exception '% has already joined another confirmed team.', v_conflict_name;
  end if;

  insert into public.teams (leader_reg_no, member_count)
  values (v_session.leader_reg_no, v_member_count)
  returning id, team_number into v_team_id, v_team_number;

  insert into public.team_members (team_id, reg_no, cgpa_group, is_leader, verified_at)
  select v_team_id, reg_no, cgpa_group, is_leader, verified_at
  from public.team_otp_verifications
  where session_id = p_session_id;

  update public.team_otp_sessions
  set status = 'confirmed',
      confirmed_team_id = v_team_id
  where id = p_session_id;

  return jsonb_build_object(
    'team_id', v_team_id,
    'team_number', v_team_number
  );
end;
$$;

revoke all on function public.confirm_team_from_session(uuid, boolean) from public, anon, authenticated;
grant execute on function public.confirm_team_from_session(uuid, boolean) to service_role;
