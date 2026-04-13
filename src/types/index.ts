export type GameType = 'badminton' | 'starcraft' | 'billiards' | 'tennis' | 'etc'
export type MemberRole = 'owner' | 'staff' | 'member' | 'guest'
export type MatchType = 'singles' | 'doubles'
export type JoinRequestStatus = 'pending' | 'approved' | 'rejected'

export interface Club {
  id: string
  name: string
  game_type: GameType
  invite_code: string
  description?: string
  created_at: string
  created_by: string
}

export interface Member {
  id: string
  club_id: string
  user_id: string | null
  nickname: string
  role: MemberRole
  elo_rating: number
  games_played: number
  wins: number
  losses: number
  created_at: string
}

export interface JoinRequest {
  id: string
  club_id: string
  user_id: string
  nickname: string
  status: JoinRequestStatus
  guest_member_id: string | null
  created_at: string
}

export interface Match {
  id: string
  club_id: string
  match_type: MatchType
  team1_member_ids: string[]
  team2_member_ids: string[]
  score1: number
  score2: number
  team1_elo_delta: number
  team2_elo_delta: number
  note?: string
  created_at: string
  created_by: string
}

export interface EloHistory {
  id: string
  member_id: string
  match_id: string
  rating_before: number
  rating_after: number
  delta: number
  created_at: string
}

export interface MatchWithMembers extends Match {
  team1_members: Member[]
  team2_members: Member[]
}

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: '클럽장',
  staff: '운영진',
  member: '모임원',
  guest: '게스트',
}
