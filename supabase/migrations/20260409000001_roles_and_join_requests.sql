-- 1. 기존 제약 제거
alter table members drop constraint members_role_check;

-- 2. 기존 역할 값 마이그레이션 (제약 추가 전에 먼저 데이터 변환)
update members set role = 'owner' where role = 'admin';
update members set role = 'staff' where role = 'participant';
update members set role = 'member' where role = 'spectator';

-- 3. 새 역할 체크 제약 추가
alter table members add constraint members_role_check
  check (role in ('owner', 'staff', 'member', 'guest'));

-- 4. 가입 요청 테이블 생성
create table join_requests (
  id uuid default gen_random_uuid() primary key,
  club_id uuid references clubs(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  nickname text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  guest_member_id uuid references members(id) on delete set null,
  created_at timestamptz default now()
);

-- 5. join_requests RLS
alter table join_requests enable row level security;

create policy "Users can view own requests or staff can view all" on join_requests for select using (
  user_id = auth.uid() or
  exists (select 1 from members where club_id = join_requests.club_id and user_id = auth.uid() and role in ('owner', 'staff'))
);
create policy "Users can submit join request" on join_requests for insert with check (
  auth.uid() = user_id
);
create policy "Owners and staff can update join requests" on join_requests for update using (
  exists (select 1 from members where club_id = join_requests.club_id and user_id = auth.uid() and role in ('owner', 'staff'))
);

-- 6. 기존 members / clubs / matches RLS 정책 제거
drop policy if exists "Admins can insert members" on members;
drop policy if exists "Admins can update members" on members;
drop policy if exists "Admins can delete members" on members;
drop policy if exists "Club admins can update clubs" on clubs;
drop policy if exists "Participants and admins can insert matches" on matches;
drop policy if exists "Admins can delete matches" on matches;

-- 7. 새 members RLS 정책 (user_id nullable 게스트 지원)
create policy "Owners and staff can insert members" on members for insert with check (
  (user_id is not null and auth.uid() = user_id) or
  exists (select 1 from members m where m.club_id = club_id and m.user_id = auth.uid() and m.role in ('owner', 'staff'))
);
create policy "Owners and staff can update members" on members for update using (
  (user_id is not null and user_id = auth.uid()) or
  exists (select 1 from members m where m.club_id = members.club_id and m.user_id = auth.uid() and m.role in ('owner', 'staff'))
);
create policy "Owners and staff can delete members" on members for delete using (
  exists (select 1 from members m where m.club_id = members.club_id and m.user_id = auth.uid() and m.role in ('owner', 'staff'))
);

-- 8. 새 clubs RLS 정책
create policy "Club owners and staff can update clubs" on clubs for update using (
  exists (select 1 from members where club_id = clubs.id and user_id = auth.uid() and role in ('owner', 'staff'))
);

-- 9. 새 matches RLS 정책
create policy "Members can insert matches" on matches for insert with check (
  exists (select 1 from members where club_id = matches.club_id and user_id = auth.uid() and role in ('owner', 'staff', 'member'))
);
create policy "Owners and staff can delete matches" on matches for delete using (
  exists (select 1 from members where club_id = matches.club_id and user_id = auth.uid() and role in ('owner', 'staff'))
);

-- 10. join_requests 인덱스
create index idx_join_requests_club_id on join_requests(club_id);
create index idx_join_requests_user_id on join_requests(user_id);
