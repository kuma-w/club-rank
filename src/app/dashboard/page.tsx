"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trophy, Plus, LogOut, Users } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Club, Member } from "@/types";

interface ClubWithMember extends Club {
  member: Member;
}

/**
 * 대시보드 페이지.
 * 로그인한 사용자가 참가한 클럽 목록을 조회하고, 새 클럽 생성이나 참가로 이동할 수 있다.
 */
export default function DashboardPage() {
  const router = useRouter();
  const [clubs, setClubs] = useState<ClubWithMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<{ email?: string; nickname?: string } | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  /**
   * 현재 로그인된 사용자 정보와 참가 중인 클럽 목록을 Supabase에서 불러온다.
   * 미인증 상태이면 로그인 페이지로 리다이렉트한다.
   */
  async function loadData() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }
    setUser({ email: user.email, nickname: user.user_metadata?.nickname });

    const { data } = await supabase
      .from("members")
      .select("*, clubs(*)")
      .eq("user_id", user.id);

    if (data) {
      setClubs(data.map((m: any) => ({ ...m.clubs, member: m })));
    }
    setLoading(false);
  }

  /**
   * 로그아웃 처리 후 홈 페이지로 이동한다.
   */
  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
  }

  const GAME_LABELS: Record<string, string> = {
    badminton: "배드민턴",
    starcraft: "스타크래프트",
    billiards: "당구",
    tennis: "테니스",
    etc: "기타",
  };

  const ROLE_LABELS: Record<string, string> = {
    admin: "관리자",
    participant: "참여자",
    spectator: "관전자",
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-primary" />
            <span className="font-bold">ClubRank</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{user?.nickname || user?.email}</span>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">내 클럽</h1>
          <div className="flex gap-2">
            <Link href="/join" className={cn(buttonVariants({ variant: "outline" }))}>
              클럽 참가
            </Link>
            <Link href="/clubs/new" className={cn(buttonVariants({ variant: "default" }))}>
              <Plus className="h-4 w-4 mr-1" />
              클럽 만들기
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map(i => (
              <div key={i} className="h-32 bg-card border border-border rounded-xl animate-pulse" />
            ))}
          </div>
        ) : clubs.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>아직 클럽이 없습니다.</p>
            <p className="text-sm mt-1">새 클럽을 만들거나 초대 코드로 참가하세요.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {clubs.map(club => (
              <Link key={club.id} href={`/club/${club.invite_code}`}>
                <Card className="hover:border-primary/50 transition-colors cursor-pointer">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-lg">{club.name}</CardTitle>
                      <Badge variant="secondary">{ROLE_LABELS[club.member.role]}</Badge>
                    </div>
                    <CardDescription>{GAME_LABELS[club.game_type] || club.game_type}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="text-muted-foreground">레이팅</span>
                      <span className="font-bold text-primary">{club.member.elo_rating}</span>
                      <span className="text-muted-foreground">{club.member.wins}승 {club.member.losses}패</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
