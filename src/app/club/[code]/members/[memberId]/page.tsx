"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Member } from "@/types";
import { ROLE_LABELS } from "@/types";

interface MatchRecord {
  id: string
  created_at: string
  score_mine: number
  score_opp: number
  my_team: Member[]
  opp_team: Member[]
  elo_delta: number
  won: boolean
}

/**
 * 멤버 개인 경기 기록 페이지.
 * 해당 멤버가 참가한 모든 경기를 최신순으로 보여준다.
 * 각 경기마다 우리 팀·상대 팀 구성, 점수, ELO 변화, 경기 일시를 표시한다.
 */
export default function MemberDetailPage() {
  const { code, memberId } = useParams<{ code: string; memberId: string }>();
  const router = useRouter();
  const [member, setMember] = useState<Member | null>(null);
  const [records, setRecords] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, [memberId]);

  /**
   * 멤버 정보, 해당 클럽의 전체 멤버 목록, 경기 기록, ELO 히스토리를 불러온다.
   */
  async function loadData() {
    const supabase = createClient();

    const { data: clubData } = await supabase
      .from("clubs").select("id").eq("invite_code", code).single();
    if (!clubData) { router.push("/dashboard"); return; }

    const { data: memberData } = await supabase
      .from("members").select().eq("id", memberId).single();
    if (!memberData) { router.push(`/club/${code}`); return; }
    setMember(memberData);

    // 클럽 전체 멤버 (닉네임 조회용)
    const { data: allMembers } = await supabase
      .from("members").select().eq("club_id", clubData.id);
    const memberMap: Record<string, Member> = {};
    (allMembers || []).forEach(m => { memberMap[m.id] = m; });

    // 이 멤버가 포함된 경기 조회
    const { data: matchesData } = await supabase
      .from("matches")
      .select()
      .eq("club_id", clubData.id)
      .or(`team1_member_ids.cs.{${memberId}},team2_member_ids.cs.{${memberId}}`)
      .order("created_at", { ascending: false });

    // ELO 히스토리 조회
    const { data: eloData } = await supabase
      .from("elo_history")
      .select()
      .eq("member_id", memberId);
    const eloMap: Record<string, number> = {};
    (eloData || []).forEach(e => { eloMap[e.match_id] = e.delta; });

    const built: MatchRecord[] = (matchesData || []).map(match => {
      const inTeam1 = (match.team1_member_ids as string[]).includes(memberId);
      const myTeamIds: string[] = inTeam1 ? match.team1_member_ids : match.team2_member_ids;
      const oppTeamIds: string[] = inTeam1 ? match.team2_member_ids : match.team1_member_ids;
      const scoreMine = inTeam1 ? match.score1 : match.score2;
      const scoreOpp = inTeam1 ? match.score2 : match.score1;

      return {
        id: match.id,
        created_at: match.created_at,
        score_mine: scoreMine,
        score_opp: scoreOpp,
        my_team: myTeamIds.map(id => memberMap[id]).filter(Boolean),
        opp_team: oppTeamIds.map(id => memberMap[id]).filter(Boolean),
        elo_delta: eloMap[match.id] ?? 0,
        won: scoreMine > scoreOpp,
      };
    });

    setRecords(built);
    setLoading(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!member) return null;

  const winRate = member.games_played > 0
    ? Math.round((member.wins / member.games_played) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href={`/club/${code}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="font-bold">개인 기록</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Member Summary */}
        <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card">
          <div className="w-14 h-14 rounded-full bg-primary/20 flex items-center justify-center text-xl font-bold text-primary">
            {member.nickname[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-lg font-bold">{member.nickname}</span>
              <Badge variant="outline" className="text-xs">{ROLE_LABELS[member.role]}</Badge>
            </div>
            <div className="text-sm text-muted-foreground mt-0.5">
              <span className="win-color font-medium">{member.wins}승</span>
              {" · "}
              <span className="lose-color font-medium">{member.losses}패</span>
              {" · "}
              <span>{member.games_played}경기</span>
              {" · "}
              <span>승률 {winRate}%</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-primary">{member.elo_rating}</div>
            <div className="text-xs text-muted-foreground">ELO</div>
          </div>
        </div>

        {/* Match History */}
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground mb-3">경기 기록 ({records.length})</h2>
          {records.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              경기 기록이 없습니다
            </div>
          ) : (
            <div className="space-y-3">
              {records.map(record => (
                <div
                  key={record.id}
                  className={`rounded-xl border p-4 space-y-3 ${record.won ? "border-l-2 border-l-green-500" : "border-l-2 border-l-red-500"} border-border bg-card`}
                >
                  {/* Date & Result */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">
                      {new Date(record.created_at).toLocaleString("ko-KR", {
                        year: "numeric", month: "2-digit", day: "2-digit",
                        hour: "2-digit", minute: "2-digit", second: "2-digit",
                        hour12: false,
                      })}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold ${record.won ? "win-color" : "lose-color"}`}>
                        {record.won ? "승" : "패"}
                      </span>
                      {record.elo_delta !== 0 && (
                        <span className={`text-xs flex items-center gap-0.5 ${record.elo_delta > 0 ? "win-color" : "lose-color"}`}>
                          {record.elo_delta > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                          {record.elo_delta > 0 ? "+" : ""}{record.elo_delta}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Teams & Score */}
                  <div className="flex items-center gap-3">
                    {/* My Team */}
                    <div className="flex-1 space-y-0.5">
                      <div className="text-xs text-muted-foreground mb-1">우리 팀</div>
                      {record.my_team.map(m => (
                        <div key={m.id} className={`text-sm font-medium ${m.id === memberId ? "text-primary" : ""}`}>
                          {m.nickname}
                        </div>
                      ))}
                    </div>

                    {/* Score */}
                    <div className="text-center px-2 shrink-0">
                      <div className="flex items-center gap-1.5 text-lg font-bold">
                        <span className={record.won ? "" : "text-muted-foreground"}>{record.score_mine}</span>
                        <span className="text-muted-foreground text-sm">:</span>
                        <span className={record.won ? "text-muted-foreground" : ""}>{record.score_opp}</span>
                      </div>
                    </div>

                    {/* Opp Team */}
                    <div className="flex-1 text-right space-y-0.5">
                      <div className="text-xs text-muted-foreground mb-1">상대 팀</div>
                      {record.opp_team.map(m => (
                        <div key={m.id} className="text-sm font-medium">{m.nickname}</div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
