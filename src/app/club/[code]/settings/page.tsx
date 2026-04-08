"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Club, Member, MemberRole } from "@/types";

export default function SettingsPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [club, setClub] = useState<Club | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [myMember, setMyMember] = useState<Member | null>(null);

  useEffect(() => { loadData(); }, [code]);

  async function loadData() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/login"); return; }

    const { data: clubData } = await supabase.from("clubs").select().eq("invite_code", code).single();
    if (!clubData) { router.push("/dashboard"); return; }
    setClub(clubData);

    const { data: membersData } = await supabase
      .from("members").select().eq("club_id", clubData.id).order("elo_rating", { ascending: false });
    if (membersData) {
      setMembers(membersData);
      const mine = membersData.find(m => m.user_id === user.id);
      if (mine?.role !== "admin") { router.push(`/club/${code}`); return; }
      setMyMember(mine);
    }
  }

  async function updateRole(memberId: string, role: MemberRole) {
    const supabase = createClient();
    const { error } = await supabase.from("members").update({ role }).eq("id", memberId);
    if (error) { toast.error("권한 변경 실패"); return; }
    setMembers(prev => prev.map(m => m.id === memberId ? { ...m, role } : m));
    toast.success("권한이 변경되었습니다");
  }

  function copyInviteCode() {
    if (!club) return;
    navigator.clipboard.writeText(club.invite_code);
    toast.success("초대 코드가 복사되었습니다");
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href={`/club/${code}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="font-bold">클럽 설정</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Invite Code */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">초대 코드</CardTitle>
            <CardDescription>이 코드를 공유하면 클럽에 참가할 수 있습니다</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <code className="flex-1 bg-muted px-4 py-3 rounded-lg font-mono text-xl tracking-widest text-center">
                {club?.invite_code}
              </code>
              <Button variant="outline" onClick={copyInviteCode}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Members Management */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">멤버 관리</CardTitle>
            <CardDescription>멤버의 권한을 변경할 수 있습니다</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {members.map(member => (
              <div key={member.id} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
                  {member.nickname[0].toUpperCase()}
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium">{member.nickname}</div>
                  <div className="text-xs text-muted-foreground">{member.elo_rating} ELO</div>
                </div>
                {member.id === myMember?.id ? (
                  <Badge variant="outline">나</Badge>
                ) : (
                  <Select
                    value={member.role}
                    onValueChange={(val) => val && updateRole(member.id, val as MemberRole)}
                  >
                    <SelectTrigger className="w-28 h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">관리자</SelectItem>
                      <SelectItem value="participant">참여자</SelectItem>
                      <SelectItem value="spectator">관전자</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
