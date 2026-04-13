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
import { Input } from "@/components/ui/input";
import { ArrowLeft, Copy, UserPlus, Check, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { INITIAL_RATING } from "@/lib/elo";
import type { Club, Member, MemberRole, JoinRequest } from "@/types";
import { ROLE_LABELS } from "@/types";

export default function SettingsPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [club, setClub] = useState<Club | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [myMember, setMyMember] = useState<Member | null>(null);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [guestName, setGuestName] = useState("");
  const [guestRating, setGuestRating] = useState<number>(INITIAL_RATING);
  const [addingGuest, setAddingGuest] = useState(false);
  /** 가입 요청 id → 연결할 게스트 member id (빈 문자열이면 신규 모임원) */
  const [approvalGuestMap, setApprovalGuestMap] = useState<Record<string, string | null>>({});
  /** 가입 요청 id → 설정할 초기 레이팅 */
  const [approvalRatingMap, setApprovalRatingMap] = useState<Record<string, number>>({});

  useEffect(() => { loadData(); }, [code]);

  /**
   * 클럽, 멤버, 가입 요청 데이터를 불러온다.
   * 클럽장·운영진이 아닌 경우 클럽 페이지로 리다이렉트한다.
   */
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
      if (!mine || (mine.role !== "owner" && mine.role !== "staff")) {
        router.push(`/club/${code}`);
        return;
      }
      setMyMember(mine);
    }

    const { data: requestsData } = await supabase
      .from("join_requests")
      .select()
      .eq("club_id", clubData.id)
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (requestsData) setJoinRequests(requestsData);
  }

  /**
   * 멤버의 역할을 변경한다. 클럽장만 역할 변경이 가능하다.
   * @param memberId - 변경할 멤버 ID
   * @param role - 새 역할
   */
  async function updateRole(memberId: string, role: MemberRole) {
    const supabase = createClient();
    const { error } = await supabase.from("members").update({ role }).eq("id", memberId);
    if (error) { toast.error("권한 변경 실패"); return; }
    setMembers(prev => prev.map(m => m.id === memberId ? { ...m, role } : m));
    toast.success("권한이 변경되었습니다");
  }

  /**
   * 초대 코드를 클립보드에 복사한다.
   */
  function copyInviteCode() {
    if (!club) return;
    navigator.clipboard.writeText(club.invite_code);
    toast.success("초대 코드가 복사되었습니다");
  }

  /**
   * 게스트를 클럽 멤버로 추가한다. user_id 없이 닉네임과 초기 레이팅을 입력받는다.
   */
  async function addGuest() {
    if (!guestName.trim() || !club) return;
    setAddingGuest(true);
    const supabase = createClient();
    const rating = Math.max(0, Math.floor(guestRating));
    const { error } = await supabase.from("members").insert({
      club_id: club.id,
      user_id: null,
      nickname: guestName.trim(),
      role: "guest",
      elo_rating: rating,
    });
    if (error) { toast.error("게스트 추가 실패"); setAddingGuest(false); return; }
    setGuestName("");
    setGuestRating(INITIAL_RATING);
    toast.success("게스트가 추가되었습니다");
    await loadData();
    setAddingGuest(false);
  }

  /**
   * 게스트 멤버를 삭제한다.
   * @param memberId - 삭제할 게스트 멤버 ID
   */
  async function removeGuest(memberId: string) {
    const supabase = createClient();
    const { error } = await supabase.from("members").delete().eq("id", memberId);
    if (error) { toast.error("게스트 삭제 실패"); return; }
    setMembers(prev => prev.filter(m => m.id !== memberId));
    toast.success("게스트가 삭제되었습니다");
  }

  /**
   * 가입 요청을 승인한다.
   * 기존 게스트와 연결하면 해당 게스트 레코드의 user_id와 레이팅을 갱신하고,
   * 새 모임원으로 추가하면 members에 새 레코드를 삽입한다.
   * @param request - 승인할 가입 요청
   */
  async function approveRequest(request: JoinRequest) {
    if (!club) return;
    const supabase = createClient();
    const selectedGuestId = approvalGuestMap[request.id] || "";
    const rating = Math.max(0, Math.floor(approvalRatingMap[request.id] ?? INITIAL_RATING));

    if (selectedGuestId) {
      // 기존 게스트 레코드에 user_id를 연결하고 모임원으로 승격 (레이팅 반영)
      const { error } = await supabase
        .from("members")
        .update({ user_id: request.user_id, nickname: request.nickname, role: "member", elo_rating: rating })
        .eq("id", selectedGuestId);
      if (error) { toast.error("승인 실패"); return; }
      setMembers(prev => prev.map(m =>
        m.id === selectedGuestId
          ? { ...m, user_id: request.user_id, nickname: request.nickname, role: "member" as MemberRole, elo_rating: rating }
          : m
      ));
    } else {
      // 신규 모임원 레코드 삽입
      const { error } = await supabase.from("members").insert({
        club_id: club.id,
        user_id: request.user_id,
        nickname: request.nickname,
        role: "member",
        elo_rating: rating,
      });
      if (error) { toast.error("승인 실패"); return; }
    }

    const { error: reqError } = await supabase
      .from("join_requests")
      .update({ status: "approved", guest_member_id: selectedGuestId || null })
      .eq("id", request.id);
    if (reqError) { toast.error("승인 처리 실패"); return; }

    setJoinRequests(prev => prev.filter(r => r.id !== request.id));
    toast.success(`${request.nickname}님의 가입을 승인했습니다`);
    if (!selectedGuestId) await loadData();
  }

  /**
   * 가입 요청을 거절한다.
   * @param requestId - 거절할 가입 요청 ID
   */
  async function rejectRequest(requestId: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("join_requests").update({ status: "rejected" }).eq("id", requestId);
    if (error) { toast.error("거절 실패"); return; }
    setJoinRequests(prev => prev.filter(r => r.id !== requestId));
    toast.success("가입 요청을 거절했습니다");
  }

  const isOwner = myMember?.role === "owner";
  const regularMembers = members.filter(m => m.role !== "guest");
  const guests = members.filter(m => m.role === "guest");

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
        {/* 초대 코드 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">초대 코드</CardTitle>
            <CardDescription>이 코드를 공유하면 클럽에 가입 요청을 할 수 있습니다</CardDescription>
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

        {/* 가입 요청 */}
        {joinRequests.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                가입 요청
                <Badge className="text-xs">{joinRequests.length}</Badge>
              </CardTitle>
              <CardDescription>
                승인하면 모임원으로 추가됩니다. 기존 게스트와 연결할 수도 있습니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {joinRequests.map(request => (
                <div key={request.id} className="space-y-2 pb-4 border-b border-border last:border-0 last:pb-0">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
                      {request.nickname[0].toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-medium">{request.nickname}</div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(request.created_at).toLocaleDateString("ko-KR")} 요청
                      </div>
                    </div>
                  </div>
                  {guests.length > 0 && (
                    <Select
                      value={approvalGuestMap[request.id] ?? ""}
                      onValueChange={val =>
                        setApprovalGuestMap(prev => ({ ...prev, [request.id]: val }))
                      }
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="게스트와 연결 (선택사항)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">신규 모임원으로 추가</SelectItem>
                        {guests.map(g => (
                          <SelectItem key={g.id} value={g.id}>{g.nickname} (게스트 · {g.elo_rating})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-muted-foreground whitespace-nowrap">초기 레이팅</label>
                    <Input
                      type="number"
                      min={0}
                      value={approvalRatingMap[request.id] ?? INITIAL_RATING}
                      onChange={e =>
                        setApprovalRatingMap(prev => ({ ...prev, [request.id]: Number(e.target.value) }))
                      }
                      className="h-8 text-xs w-24"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" className="flex-1 h-8" onClick={() => approveRequest(request)}>
                      <Check className="h-3.5 w-3.5 mr-1" />
                      승인
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 h-8"
                      onClick={() => rejectRequest(request.id)}
                    >
                      <X className="h-3.5 w-3.5 mr-1" />
                      거절
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* 멤버 관리 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">멤버 관리</CardTitle>
            <CardDescription>
              {isOwner
                ? "클럽장·운영진·모임원의 역할을 조정할 수 있습니다"
                : "클럽 멤버 목록입니다"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {regularMembers.map(member => (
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
                ) : isOwner ? (
                  <Select
                    value={member.role}
                    onValueChange={val => val && updateRole(member.id, val as MemberRole)}
                  >
                    <SelectTrigger className="w-24 h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="owner">클럽장</SelectItem>
                      <SelectItem value="staff">운영진</SelectItem>
                      <SelectItem value="member">모임원</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Badge variant="secondary" className="text-xs">
                    {ROLE_LABELS[member.role]}
                  </Badge>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* 게스트 관리 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">게스트 관리</CardTitle>
            <CardDescription>회원가입 없이 임시로 멤버를 추가할 수 있습니다</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="닉네임"
                value={guestName}
                onChange={e => setGuestName(e.target.value)}
                className="h-9"
                onKeyDown={e => {
                  if (e.key === "Enter") { e.preventDefault(); addGuest(); }
                }}
              />
              <Input
                type="number"
                min={0}
                value={guestRating}
                onChange={e => setGuestRating(Number(e.target.value))}
                className="h-9 w-24 text-center"
                placeholder="레이팅"
              />
              <Button size="sm" onClick={addGuest} disabled={!guestName.trim() || addingGuest}>
                <UserPlus className="h-4 w-4 mr-1" />
                추가
              </Button>
            </div>
            {guests.length > 0 ? (
              <div className="space-y-2">
                {guests.map(guest => (
                  <div key={guest.id} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">
                      {guest.nickname[0].toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-medium">{guest.nickname}</div>
                      <div className="text-xs text-muted-foreground">{guest.elo_rating} ELO · 게스트</div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => removeGuest(guest.id)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-2">등록된 게스트가 없습니다</p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
