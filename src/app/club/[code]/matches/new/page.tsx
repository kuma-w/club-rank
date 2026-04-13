"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Member } from "@/types";
import { calculateMatchElo } from "@/lib/elo";

/**
 * 로컬 시간을 datetime-local input에 맞는 문자열로 변환합니다.
 * @param date - 변환할 Date 객체
 * @returns "YYYY-MM-DDTHH:mm:ss" 형식 문자열
 */
function toLocalDatetimeString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/**
 * 경기 기록 페이지
 * 팀 구성, 점수, 경기 일시 입력 후 제출하면 ELO를 즉시 계산하여 DB에 반영합니다.
 */
export default function NewMatchPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [clubId, setClubId] = useState<string>("");
  const [members, setMembers] = useState<Member[]>([]);
  const [team1, setTeam1] = useState<string[]>([]);
  const [team2, setTeam2] = useState<string[]>([]);
  const [score1, setScore1] = useState("0");
  const [score2, setScore2] = useState("0");
  const [note, setNote] = useState("");
  const [matchedAt, setMatchedAt] = useState(() => toLocalDatetimeString(new Date()));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, [code]);

  /** 클럽 ID와 멤버 목록을 Supabase에서 불러옵니다. */
  async function loadData() {
    const supabase = createClient();
    const { data: club } = await supabase.from("clubs").select("id").eq("invite_code", code).single();
    if (!club) return;
    setClubId(club.id);

    const { data } = await supabase
      .from("members")
      .select()
      .eq("club_id", club.id)
      .order("elo_rating", { ascending: false });
    if (data) setMembers(data);
  }

  /**
   * 멤버를 특정 팀에 추가하거나 제거합니다.
   * 이미 반대 팀에 있는 멤버는 선택할 수 없습니다.
   * @param memberId - 토글할 멤버 ID
   * @param team - 대상 팀 번호 (1 또는 2)
   */
  function toggleMember(memberId: string, team: 1 | 2) {
    const otherTeam = team === 1 ? team2 : team1;
    if (otherTeam.includes(memberId)) return;

    if (team === 1) {
      setTeam1(prev =>
        prev.includes(memberId) ? prev.filter(id => id !== memberId) : [...prev, memberId]
      );
    } else {
      setTeam2(prev =>
        prev.includes(memberId) ? prev.filter(id => id !== memberId) : [...prev, memberId]
      );
    }
  }

  /**
   * 경기를 DB에 저장하고 ELO 레이팅을 즉시 갱신합니다.
   * matches, members(elo_rating/wins/losses), elo_history를 순서대로 업데이트합니다.
   * @param e - 폼 제출 이벤트
   */
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (team1.length === 0 || team2.length === 0) {
      toast.error("각 팀에 최소 1명이 필요합니다");
      return;
    }
    if (parseInt(score1) === parseInt(score2)) {
      toast.error("무승부는 현재 지원되지 않습니다");
      return;
    }
    setLoading(true);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/login"); return; }

    const t1Ratings = team1.map(id => members.find(m => m.id === id)!.elo_rating);
    const t2Ratings = team2.map(id => members.find(m => m.id === id)!.elo_rating);
    const s1 = parseInt(score1);
    const s2 = parseInt(score2);

    const eloResult = calculateMatchElo(t1Ratings, t2Ratings, s1, s2);

    const { data: match, error } = await supabase
      .from("matches")
      .insert({
        club_id: clubId,
        match_type: team1.length === 1 ? "singles" : "doubles",
        team1_member_ids: team1,
        team2_member_ids: team2,
        score1: s1,
        score2: s2,
        team1_elo_delta: eloResult.team1Delta,
        team2_elo_delta: eloResult.team2Delta,
        note: note || null,
        created_at: new Date(matchedAt).toISOString(),
        created_by: user.id,
      })
      .select()
      .single();

    if (error) { toast.error("경기 기록 실패"); setLoading(false); return; }

    for (let i = 0; i < team1.length; i++) {
      const member = members.find(m => m.id === team1[i])!;
      const newRating = eloResult.team1NewRatings[i];
      const won = s1 > s2;

      await supabase.from("members").update({
        elo_rating: newRating,
        games_played: member.games_played + 1,
        wins: member.wins + (won ? 1 : 0),
        losses: member.losses + (won ? 0 : 1),
      }).eq("id", member.id);

      await supabase.from("elo_history").insert({
        member_id: member.id,
        match_id: match.id,
        rating_before: member.elo_rating,
        rating_after: newRating,
        delta: eloResult.team1Delta,
      });
    }

    for (let i = 0; i < team2.length; i++) {
      const member = members.find(m => m.id === team2[i])!;
      const newRating = eloResult.team2NewRatings[i];
      const won = s2 > s1;

      await supabase.from("members").update({
        elo_rating: newRating,
        games_played: member.games_played + 1,
        wins: member.wins + (won ? 1 : 0),
        losses: member.losses + (won ? 0 : 1),
      }).eq("id", member.id);

      await supabase.from("elo_history").insert({
        member_id: member.id,
        match_id: match.id,
        rating_before: member.elo_rating,
        rating_after: newRating,
        delta: eloResult.team2Delta,
      });
    }

    toast.success("경기가 기록되었습니다!");
    router.push(`/club/${code}`);
  }

  /**
   * ID로 멤버 객체를 찾아 반환합니다.
   * @param id - 찾을 멤버 ID
   * @returns 멤버 객체 또는 undefined
   */
  const getMemberById = (id: string) => members.find(m => m.id === id);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href={`/club/${code}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="font-bold">경기 기록</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Team Selection */}
          <div className="grid grid-cols-2 gap-4">
            {([1, 2] as const).map(team => (
              <Card key={team} className={team === 1 ? "border-blue-500/30" : "border-red-500/30"}>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className={`text-sm ${team === 1 ? "text-blue-400" : "text-red-400"}`}>
                    팀 {team}
                    {(team === 1 ? team1 : team2).length > 0 && (
                      <span className="ml-2 text-muted-foreground font-normal">
                        ({(team === 1 ? team1 : team2).length}명)
                      </span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-1.5">
                  {members.map(member => {
                    const inThisTeam = (team === 1 ? team1 : team2).includes(member.id);
                    const inOtherTeam = (team === 1 ? team2 : team1).includes(member.id);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => toggleMember(member.id, team)}
                        disabled={inOtherTeam}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors
                          ${inThisTeam
                            ? team === 1 ? "bg-blue-500/20 border border-blue-500/50" : "bg-red-500/20 border border-red-500/50"
                            : inOtherTeam
                            ? "opacity-30 cursor-not-allowed bg-muted"
                            : "bg-secondary hover:bg-secondary/80 border border-transparent"
                          }`}
                      >
                        <span className="font-medium">{member.nickname}</span>
                        <span className="text-xs text-muted-foreground">{member.elo_rating}</span>
                      </button>
                    );
                  })}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Score */}
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-4">
                <div className="flex-1 space-y-1">
                  <Label className="text-blue-400 text-xs">팀 1 점수</Label>
                  <Input
                    type="number"
                    min="0"
                    value={score1}
                    onChange={e => setScore1(e.target.value)}
                    className="text-center text-2xl font-bold h-14"
                  />
                </div>
                <div className="text-2xl font-bold text-muted-foreground mt-5">:</div>
                <div className="flex-1 space-y-1">
                  <Label className="text-red-400 text-xs">팀 2 점수</Label>
                  <Input
                    type="number"
                    min="0"
                    value={score2}
                    onChange={e => setScore2(e.target.value)}
                    className="text-center text-2xl font-bold h-14"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ELO Preview */}
          {team1.length > 0 && team2.length > 0 && parseInt(score1) !== parseInt(score2) && (
            <Card className="border-dashed">
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground mb-3 text-center">예상 레이팅 변화</p>
                <div className="flex justify-between text-sm">
                  {(() => {
                    const t1 = team1.map(id => getMemberById(id)!.elo_rating);
                    const t2 = team2.map(id => getMemberById(id)!.elo_rating);
                    const result = calculateMatchElo(t1, t2, parseInt(score1), parseInt(score2));
                    return (
                      <>
                        <span className={result.team1Delta > 0 ? "win-color" : "lose-color"}>
                          팀1 {result.team1Delta > 0 ? "+" : ""}{result.team1Delta}
                        </span>
                        <span className={result.team2Delta > 0 ? "win-color" : "lose-color"}>
                          팀2 {result.team2Delta > 0 ? "+" : ""}{result.team2Delta}
                        </span>
                      </>
                    );
                  })()}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Date & Time */}
          <div className="space-y-2">
            <Label className="text-muted-foreground">경기 일시</Label>
            <Input
              type="datetime-local"
              step="1"
              value={matchedAt}
              onChange={e => setMatchedAt(e.target.value)}
            />
          </div>

          {/* Note */}
          <div className="space-y-2">
            <Label className="text-muted-foreground">메모 (선택)</Label>
            <Input placeholder="경기 메모를 입력하세요" value={note} onChange={e => setNote(e.target.value)} />
          </div>

          <Button type="submit" className="w-full h-12 text-base" disabled={loading}>
            {loading ? "기록 중..." : "경기 기록 완료"}
          </Button>
        </form>
      </main>
    </div>
  );
}
