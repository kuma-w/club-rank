"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, RefreshCw, Zap, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Member } from "@/types";
import { calculateTeamRating } from "@/lib/elo";

/** 자동 매칭 결과 */
interface MatchResult {
  /** 팀1 멤버 목록 */
  team1: Member[];
  /** 팀2 멤버 목록 */
  team2: Member[];
  /** 두 팀 간 평균 레이팅 차이 */
  ratingDiff: number;
  /** 균형도 (0~100, 높을수록 균형) */
  balance: number;
}

/**
 * 선택된 플레이어 중 레이팅 균형이 가장 좋은 팀 조합을 찾습니다.
 * 완전 탐색(조합)으로 모든 경우의 수를 비교하여 최적 매칭을 반환합니다.
 * @param players - 참가 플레이어 목록 (레이팅 내림차순 정렬 권장)
 * @param teamSize - 팀당 인원 수
 * @returns 최적 매칭 결과, 인원이 부족하면 null
 */
function findBestMatching(players: Member[], teamSize: number): MatchResult | null {
  if (players.length < teamSize * 2) return null;

  const selected = players.slice(0, teamSize * 2);
  let bestResult: MatchResult | null = null;

  /**
   * 배열에서 k개를 선택하는 모든 조합을 반환합니다.
   * @param arr - 원본 배열
   * @param k - 선택할 개수
   * @returns 모든 조합 배열
   */
  function getCombinations<T>(arr: T[], k: number): T[][] {
    if (k === 0) return [[]];
    if (arr.length === 0) return [];
    const [first, ...rest] = arr;
    const withFirst = getCombinations(rest, k - 1).map(c => [first, ...c]);
    const withoutFirst = getCombinations(rest, k);
    return [...withFirst, ...withoutFirst];
  }

  const combinations = getCombinations(selected, teamSize);

  for (const team1 of combinations) {
    const team1Ids = new Set(team1.map(p => p.id));
    const team2 = selected.filter(p => !team1Ids.has(p.id));
    if (team2.length !== teamSize) continue;

    const rating1 = calculateTeamRating(team1.map(p => p.elo_rating));
    const rating2 = calculateTeamRating(team2.map(p => p.elo_rating));
    const diff = Math.abs(rating1 - rating2);
    const balance = Math.max(0, 100 - diff / 5);

    if (!bestResult || diff < bestResult.ratingDiff) {
      bestResult = { team1, team2, ratingDiff: diff, balance };
    }
  }

  return bestResult;
}

/**
 * 자동 매칭 페이지
 * 참가자를 선택하고 팀 크기를 설정하면 ELO 레이팅 기반으로 최적 팀을 자동 구성합니다.
 */
export default function MatchingPage() {
  const { code } = useParams<{ code: string }>();
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedPlayers, setSelectedPlayers] = useState<string[]>([]);
  const [teamSize, setTeamSize] = useState(2);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadMembers(); }, [code]);

  /** 클럽 코드로 클럽과 멤버 목록을 불러옵니다. 전원 기본 선택 상태로 초기화됩니다. */
  async function loadMembers() {
    const supabase = createClient();
    const { data: club } = await supabase.from("clubs").select("id").eq("invite_code", code).single();
    if (!club) return;
    const { data } = await supabase.from("members").select().eq("club_id", club.id).order("elo_rating", { ascending: false });
    if (data) {
      setMembers(data);
      setSelectedPlayers(data.map((m: Member) => m.id));
    }
    setLoading(false);
  }

  /**
   * 플레이어 선택 상태를 토글합니다. 선택 변경 시 이전 매칭 결과를 초기화합니다.
   * @param id - 토글할 멤버 ID
   */
  function togglePlayer(id: string) {
    setSelectedPlayers(prev =>
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    );
    setMatchResult(null);
  }

  /** 선택된 플레이어로 최적 팀 매칭을 생성하고 결과를 상태에 저장합니다. */
  function generateMatching() {
    const selected = members.filter(m => selectedPlayers.includes(m.id));
    if (selected.length < teamSize * 2) {
      toast.error(`최소 ${teamSize * 2}명이 필요합니다`);
      return;
    }
    const result = findBestMatching(selected, teamSize);
    setMatchResult(result);
  }

  /**
   * 균형도 수치에 따른 Tailwind 색상 클래스를 반환합니다.
   * @param balance - 0~100 균형도 값
   * @returns Tailwind 텍스트 색상 클래스
   */
  const balanceColor = (balance: number) =>
    balance >= 80 ? "text-green-400" : balance >= 60 ? "text-yellow-400" : "text-red-400";

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href={`/club/${code}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-bold">자동 매칭</h1>
            <p className="text-xs text-muted-foreground">ELO 레이팅 기반 균형 팀 구성</p>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Team Size */}
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">팀 구성</span>
          {[1, 2, 3].map(n => (
            <Button
              key={n}
              size="sm"
              variant={teamSize === n ? "default" : "outline"}
              onClick={() => { setTeamSize(n); setMatchResult(null); }}
            >
              {n}vs{n}
            </Button>
          ))}
        </div>

        {/* Player Selection */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">참가자 선택 ({selectedPlayers.length}명 선택)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {members.map(member => {
              const selected = selectedPlayers.includes(member.id);
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => togglePlayer(member.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-colors
                    ${selected ? "bg-primary/20 border border-primary/50" : "bg-secondary hover:bg-secondary/80 border border-transparent"}`}
                >
                  <div className="flex items-center gap-3">
                    {selected && <Check className="h-3.5 w-3.5 text-primary" />}
                    {!selected && <div className="w-3.5 h-3.5" />}
                    <span className="font-medium">{member.nickname}</span>
                  </div>
                  <span className="text-muted-foreground">{member.elo_rating}</span>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Generate Button */}
        <Button onClick={generateMatching} className="w-full h-12" size="lg">
          <Zap className="h-4 w-4 mr-2" />
          최적 팀 매칭 생성
        </Button>

        {/* Result */}
        {matchResult && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">매칭 결과</h2>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">균형도</span>
                <span className={`font-bold ${balanceColor(matchResult.balance)}`}>
                  {matchResult.balance.toFixed(0)}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {([matchResult.team1, matchResult.team2] as const).map((team, ti) => (
                <Card key={ti} className={ti === 0 ? "border-blue-500/30" : "border-red-500/30"}>
                  <CardHeader className="pb-2 pt-3 px-4">
                    <div className="flex items-center justify-between">
                      <CardTitle className={`text-sm ${ti === 0 ? "text-blue-400" : "text-red-400"}`}>
                        팀 {ti + 1}
                      </CardTitle>
                      <Badge variant="outline" className="text-xs">
                        avg {calculateTeamRating(team.map(m => m.elo_rating)).toFixed(0)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="px-4 pb-3 space-y-1.5">
                    {team.map(m => (
                      <div key={m.id} className="flex justify-between text-sm">
                        <span>{m.nickname}</span>
                        <span className="text-muted-foreground">{m.elo_rating}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>

            {matchResult.ratingDiff > 0 && (
              <p className="text-center text-xs text-muted-foreground">
                레이팅 차이: {matchResult.ratingDiff.toFixed(0)}
              </p>
            )}

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={generateMatching}>
                <RefreshCw className="h-4 w-4 mr-2" />
                다시 매칭
              </Button>
              <Link href={`/club/${code}/matches/new`} className={cn(buttonVariants(), "flex-1 text-center")}>
                경기 기록하기
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
