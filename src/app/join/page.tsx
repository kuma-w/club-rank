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
import { INITIAL_RATING } from "@/lib/elo";

export default function JoinPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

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

    const nickname = user.user_metadata?.nickname || user.email?.split("@")[0] || "멤버";
    await supabase.from("members").insert({
      club_id: club.id,
      user_id: user.id,
      nickname,
      role: "spectator",
      elo_rating: INITIAL_RATING,
    });

    toast.success(`${club.name}에 참가했습니다!`);
    router.push(`/club/${club.invite_code}`);
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
          <ArrowLeft className="h-4 w-4 mr-1" /> 돌아가기
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>클럽 참가</CardTitle>
            <CardDescription>초대 코드 8자리를 입력하세요</CardDescription>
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
                {loading ? "참가 중..." : "참가하기"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
