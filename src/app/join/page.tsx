"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * 클럽 가입 요청 페이지.
 * 초대 코드 8자리를 입력해 클럽장·운영진에게 가입 요청을 보낸다.
 * 승인 후 모임원으로 등록된다.
 */
export default function JoinPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  /**
   * 가입 요청 폼 제출 핸들러.
   * 초대 코드로 클럽을 찾아 join_requests 테이블에 pending 상태로 요청을 저장한다.
   * @param e - 폼 제출 이벤트
   */
  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/login"); return; }

    const { data: club } = await supabase
      .from("clubs")
      .select()
      .eq("invite_code", code.toUpperCase())
      .single();

    if (!club) { toast.error("유효하지 않은 초대 코드입니다"); setLoading(false); return; }

    // 이미 멤버인지 확인
    const { data: existing } = await supabase
      .from("members")
      .select()
      .eq("club_id", club.id)
      .eq("user_id", user.id)
      .single();

    if (existing) {
      toast.info("이미 참가 중인 클럽입니다");
      router.push(`/club/${club.invite_code}`);
      return;
    }

    // 이미 대기 중인 요청이 있는지 확인
    const { data: pendingRequest } = await supabase
      .from("join_requests")
      .select()
      .eq("club_id", club.id)
      .eq("user_id", user.id)
      .eq("status", "pending")
      .single();

    if (pendingRequest) {
      toast.info("이미 가입 요청이 접수되어 있습니다. 승인을 기다려주세요.");
      setLoading(false);
      return;
    }

    const nickname = user.user_metadata?.nickname || user.email?.split("@")[0] || "멤버";
    const { error } = await supabase.from("join_requests").insert({
      club_id: club.id,
      user_id: user.id,
      nickname,
      status: "pending",
    });

    if (error) { toast.error("가입 요청 실패"); setLoading(false); return; }

    toast.success(`${club.name}에 가입 요청을 보냈습니다. 클럽장·운영진의 승인을 기다려주세요.`);
    router.push("/dashboard");
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
          <ArrowLeft className="h-4 w-4 mr-1" /> 돌아가기
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>클럽 가입 요청</CardTitle>
            <CardDescription>초대 코드 8자리를 입력하면 클럽장·운영진에게 요청이 전달됩니다</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleJoin} className="space-y-4">
              <div className="space-y-2">
                <Label>초대 코드</Label>
                <Input
                  placeholder="예) ABCD1234"
                  value={code}
                  onChange={e => setCode(e.target.value.toUpperCase())}
                  maxLength={8}
                  className="uppercase tracking-widest text-lg text-center font-mono"
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading || code.length < 8}>
                {loading ? "요청 중..." : "가입 요청 보내기"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
