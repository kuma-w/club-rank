"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trophy, Share2, Plus, Settings, Zap, TrendingUp, TrendingDown } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Club, Member, MatchWithMembers } from "@/types";
import { ROLE_LABELS } from "@/types";

export default function ClubPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [club, setClub] = useState<Club | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [matches, setMatches] = useState<MatchWithMembers[]>([]);
  const [myMember, setMyMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadClub();
  }, [code]);

  async function loadClub() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const { data: clubData } = await supabase
      .from("clubs")
      .select()
      .eq("invite_code", code)
      .single();

    if (!clubData) { router.push("/dashboard"); return; }
    setClub(clubData);

    const { data: membersData } = await supabase
      .from("members")
      .select()
      .eq("club_id", clubData.id)
      .order("elo_rating", { ascending: false });

    if (membersData) setMembers(membersData);

    if (user) {
      const mine = membersData?.find(m => m.user_id === user.id);
      setMyMember(mine || null);
    }

    const { data: matchesData } = await supabase
      .from("matches")
      .select()
      .eq("club_id", clubData.id)
      .order("created_at", { ascending: false })
      .limit(20);

    if (matchesData) {
      const enriched = matchesData.map((match: any) => {
        const getMembersByIds = (ids: string[]) =>
          (membersData || []).filter(m => ids.includes(m.id));
        return {
          ...match,
          team1_members: getMembersByIds(match.team1_member_ids),
          team2_members: getMembersByIds(match.team2_member_ids),
        };
      });
      setMatches(enriched);
    }

    setLoading(false);
  }

  function handleShare() {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    toast.success("링크가 복사되었습니다");
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!club) return null;

  const GAME_LABELS: Record<string, string> = {
    badminton: "배드민턴", starcraft: "스타크래프트",
    billiards: "당구", tennis: "테니스", etc: "기타",
  };

  const isManager = myMember?.role === "owner" || myMember?.role === "staff";
  const canRecord = myMember?.role === "owner" || myMember?.role === "staff" || myMember?.role === "member";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <Trophy className="h-5 w-5 text-primary" />
            <span className="font-bold">ClubRank</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleShare}>
              <Share2 className="h-4 w-4 mr-1" />
              공유
            </Button>
            {canRecord && (
              <Link href={`/club/${code}/matches/new`} className={cn(buttonVariants({ size: "sm" }))}>
                <Plus className="h-4 w-4 mr-1" />
                경기 기록
              </Link>
            )}
            {isManager && (
              <Link href={`/club/${code}/settings`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
                <Settings className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Club Info */}
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{club.name}</h1>
            <Badge variant="secondary">{GAME_LABELS[club.game_type]}</Badge>
          </div>
          {club.description && <p className="text-muted-foreground text-sm">{club.description}</p>}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>초대코드</span>
            <code className="bg-muted px-2 py-0.5 rounded font-mono tracking-widest">{club.invite_code}</code>
          </div>
        </div>

        {/* Auto Matching Button */}
        {canRecord && (
          <Link
            href={`/club/${code}/matching`}
            className="w-full flex items-center justify-center gap-2 border border-dashed border-primary/40 text-primary hover:bg-primary/5 rounded-lg py-2.5 text-sm font-medium transition-colors"
          >
            <Zap className="h-4 w-4" />
            자동 매칭 시작
          </Link>
        )}

        <Tabs defaultValue="ranking">
          <TabsList className="w-full">
            <TabsTrigger value="ranking" className="flex-1">랭킹</TabsTrigger>
            <TabsTrigger value="matches" className="flex-1">경기 기록</TabsTrigger>
          </TabsList>

          {/* Ranking Tab */}
          <TabsContent value="ranking" className="space-y-2 mt-4">
            {members.map((member, idx) => (
              <Link
                key={member.id}
                href={`/club/${code}/members/${member.id}`}
                className={`flex items-center gap-4 p-4 rounded-xl border transition-colors cursor-pointer
                  ${myMember?.id === member.id ? "border-primary/50 bg-primary/5" : "border-border bg-card hover:border-border/80"}`}
              >
                {/* Rank */}
                <div className={`w-8 text-center font-bold text-lg
                  ${idx === 0 ? "text-yellow-400" : idx === 1 ? "text-gray-300" : idx === 2 ? "text-amber-600" : "text-muted-foreground"}`}>
                  {idx + 1}
                </div>

                {/* Avatar */}
                <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary">
                  {member.nickname[0].toUpperCase()}
                </div>

                {/* Name & Role */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold truncate">{member.nickname}</span>
                    {member.role === "owner" && <Badge variant="outline" className="text-xs">클럽장</Badge>}
                    {member.role === "staff" && <Badge variant="outline" className="text-xs">운영진</Badge>}
                    {member.role === "guest" && <Badge variant="secondary" className="text-xs text-muted-foreground">게스트</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground">{member.games_played}경기</div>
                </div>

                {/* Stats */}
                <div className="text-right space-y-0.5">
                  <div className="font-bold text-lg">{member.elo_rating}</div>
                  <div className="text-xs text-muted-foreground">
                    <span className="win-color">{member.wins}W</span>
                    {" · "}
                    <span className="lose-color">{member.losses}L</span>
                  </div>
                </div>
              </Link>
            ))}
          </TabsContent>

          {/* Matches Tab */}
          <TabsContent value="matches" className="space-y-3 mt-4">
            {matches.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <p>경기 기록이 없습니다</p>
              </div>
            ) : (
              matches.map(match => {
                const team1Won = match.score1 > match.score2;
                const myTeamIsTeam1 = myMember && match.team1_member_ids.includes(myMember.id);
                const myTeamIsTeam2 = myMember && match.team2_member_ids.includes(myMember.id);
                const iWon = (myTeamIsTeam1 && team1Won) || (myTeamIsTeam2 && !team1Won);
                const iLost = (myTeamIsTeam1 && !team1Won) || (myTeamIsTeam2 && team1Won);
                const borderColor = iWon ? "border-l-green-500" : iLost ? "border-l-red-500" : "border-l-border";
                return (
                  <div key={match.id} className={`rounded-xl border border-border border-l-2 ${borderColor} bg-card p-4 space-y-3`}>
                    {/* Date & ELO */}
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">
                        {new Date(match.created_at).toLocaleString("ko-KR", {
                          year: "numeric", month: "2-digit", day: "2-digit",
                          hour: "2-digit", minute: "2-digit", second: "2-digit",
                          hour12: false,
                        })}
                      </span>
                      <div className="flex items-center gap-2">
                        {iWon && <span className="text-xs font-bold win-color">승</span>}
                        {iLost && <span className="text-xs font-bold lose-color">패</span>}
                      </div>
                    </div>

                    {/* Teams & Score */}
                    <div className="flex items-center gap-3">
                      {/* Team 1 */}
                      <div className={`flex-1 space-y-0.5 ${team1Won ? "" : "opacity-60"}`}>
                        <div className="text-xs text-muted-foreground mb-1">팀 1</div>
                        {match.team1_members.map(m => (
                          <div key={m.id} className={`text-sm font-medium ${myMember?.id === m.id ? "text-primary" : ""}`}>
                            {m.nickname}
                          </div>
                        ))}
                        {match.team1_elo_delta !== 0 && (
                          <div className={`text-xs flex items-center gap-0.5 ${match.team1_elo_delta > 0 ? "win-color" : "lose-color"}`}>
                            {match.team1_elo_delta > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                            {match.team1_elo_delta > 0 ? "+" : ""}{match.team1_elo_delta}
                          </div>
                        )}
                      </div>

                      {/* Score */}
                      <div className="text-center px-2 shrink-0">
                        <div className="flex items-center gap-1.5 text-lg font-bold">
                          <span className={team1Won ? "" : "text-muted-foreground"}>{match.score1}</span>
                          <span className="text-muted-foreground text-sm">:</span>
                          <span className={team1Won ? "text-muted-foreground" : ""}>{match.score2}</span>
                        </div>
                      </div>

                      {/* Team 2 */}
                      <div className={`flex-1 text-right space-y-0.5 ${team1Won ? "opacity-60" : ""}`}>
                        <div className="text-xs text-muted-foreground mb-1 text-right">팀 2</div>
                        {match.team2_members.map(m => (
                          <div key={m.id} className={`text-sm font-medium ${myMember?.id === m.id ? "text-primary" : ""}`}>
                            {m.nickname}
                          </div>
                        ))}
                        {match.team2_elo_delta !== 0 && (
                          <div className={`text-xs flex items-center justify-end gap-0.5 ${match.team2_elo_delta > 0 ? "win-color" : "lose-color"}`}>
                            {match.team2_elo_delta > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                            {match.team2_elo_delta > 0 ? "+" : ""}{match.team2_elo_delta}
                          </div>
                        )}
                      </div>
                    </div>

                    {match.note && (
                      <p className="text-xs text-muted-foreground pt-2 border-t border-border">{match.note}</p>
                    )}
                  </div>
                );
              })
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
