-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Clubs table
create table clubs (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  game_type text not null default 'badminton',
  invite_code text unique not null,
  description text,
  created_at timestamptz default now(),
  created_by uuid references auth.users(id) on delete cascade
);

-- Members table
create table members (
  id uuid default uuid_generate_v4() primary key,
  club_id uuid references clubs(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  nickname text not null,
  role text not null default 'spectator' check (role in ('admin', 'participant', 'spectator')),
  elo_rating integer not null default 1000,
  games_played integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  created_at timestamptz default now(),
  unique(club_id, user_id)
);

-- Matches table
create table matches (
  id uuid default uuid_generate_v4() primary key,
  club_id uuid references clubs(id) on delete cascade,
  match_type text not null default 'doubles' check (match_type in ('singles', 'doubles')),
  team1_member_ids uuid[] not null,
  team2_member_ids uuid[] not null,
  score1 integer not null default 0,
  score2 integer not null default 0,
  team1_elo_delta integer not null default 0,
  team2_elo_delta integer not null default 0,
  note text,
  created_at timestamptz default now(),
  created_by uuid references auth.users(id)
);

-- ELO history table
create table elo_history (
  id uuid default uuid_generate_v4() primary key,
  member_id uuid references members(id) on delete cascade,
  match_id uuid references matches(id) on delete cascade,
  rating_before integer not null,
  rating_after integer not null,
  delta integer not null,
  created_at timestamptz default now()
);

-- Row Level Security
alter table clubs enable row level security;
alter table members enable row level security;
alter table matches enable row level security;
alter table elo_history enable row level security;

-- RLS Policies: clubs
create policy "Anyone can view clubs" on clubs for select using (true);
create policy "Authenticated users can create clubs" on clubs for insert with check (auth.uid() = created_by);
create policy "Club admins can update clubs" on clubs for update using (
  exists (select 1 from members where club_id = clubs.id and user_id = auth.uid() and role = 'admin')
);

-- RLS Policies: members
create policy "Anyone can view members" on members for select using (true);
create policy "Admins can insert members" on members for insert with check (
  auth.uid() = user_id or
  exists (select 1 from members m where m.club_id = club_id and m.user_id = auth.uid() and m.role = 'admin')
);
create policy "Admins can update members" on members for update using (
  user_id = auth.uid() or
  exists (select 1 from members m where m.club_id = members.club_id and m.user_id = auth.uid() and m.role = 'admin')
);
create policy "Admins can delete members" on members for delete using (
  exists (select 1 from members m where m.club_id = members.club_id and m.user_id = auth.uid() and m.role = 'admin')
);

-- RLS Policies: matches
create policy "Anyone can view matches" on matches for select using (true);
create policy "Participants and admins can insert matches" on matches for insert with check (
  exists (select 1 from members where club_id = matches.club_id and user_id = auth.uid() and role in ('admin', 'participant'))
);
create policy "Admins can delete matches" on matches for delete using (
  exists (select 1 from members where club_id = matches.club_id and user_id = auth.uid() and role = 'admin')
);

-- RLS Policies: elo_history
create policy "Anyone can view elo history" on elo_history for select using (true);
create policy "System can insert elo history" on elo_history for insert with check (true);

-- Indexes
create index idx_members_club_id on members(club_id);
create index idx_members_elo on members(club_id, elo_rating desc);
create index idx_matches_club_id on matches(club_id);
create index idx_elo_history_member_id on elo_history(member_id);

-- Function: generate invite code
create or replace function generate_invite_code()
returns text as $$
declare
  chars text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result text := '';
  i int;
begin
  for i in 1..8 loop
    result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  end loop;
  return result;
end;
$$ language plpgsql;
