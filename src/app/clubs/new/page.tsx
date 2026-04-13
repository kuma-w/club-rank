"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { INITIAL_RATING } from "@/lib/elo";

/**
 * 8자리 영문 대문자 및 숫자 조합의 랜덤 초대 코드를 생성한다.
 * @returns 생성된 8자리 초대 코드 문자열
 */
function generateInviteCode() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  return Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

/**
 * 새 클럽 생성 페이지.
 * 클럽 이름, 게임 종류, 설명을 입력받아 클럽을 생성하고 생성자를 클럽장(owner)으로 등록한다.
 */
export default function NewClubPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [gameType, setGameType] = useState("badminton");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  /**
   * 클럽 생성 폼 제출 핸들러.
   * 초대 코드를 생성하고 클럽 및 클럽장 멤버를 Supabase에 저장한 뒤 클럽 페이지로 이동한다.
   * @param e - 폼 제출 이벤트
   */
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/login"); return; }

    const invite_code = generateInviteCode();

    const { data: club, error } = await supabase
      .from("clubs")
      .insert({ name, game_type: gameType, description, invite_code, created_by: user.id })
      .select()
      .single();

    if (error) { toast.error("클럽 생성 실패"); setLoading(false); return; }

    const nickname = user.user_metadata?.nickname || user.email?.split("@")[0] || "클럽장";
    await supabase.from("members").insert({
      club_id: club.id,
      user_id: user.id,
      nickname,
      role: "owner",
      elo_rating: INITIAL_RATING,
    });

    toast.success("클럽이 생성되었습니다!");
    router.push(`/club/${invite_code}`);
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
          <ArrowLeft className="h-4 w-4 mr-1" /> 돌아가기
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>새 클럽 만들기</CardTitle>
            <CardDescription>클럽 정보를 입력하세요</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>클럽 이름</Label>
                <Input placeholder="예) 화요일 배드민턴 모임" value={name} onChange={e => setName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>게임 종류</Label>
                <Select value={gameType} onValueChange={(val) => val && setGameType(val)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="badminton">배드민턴</SelectItem>
                    <SelectItem value="starcraft">스타크래프트</SelectItem>
                    <SelectItem value="billiards">당구</SelectItem>
                    <SelectItem value="tennis">테니스</SelectItem>
                    <SelectItem value="etc">기타</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>설명 (선택)</Label>
                <Input placeholder="클럽 설명을 입력하세요" value={description} onChange={e => setDescription(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "생성 중..." : "클럽 만들기"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
