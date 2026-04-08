import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Trophy, Zap, Users, BarChart2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 서비스 소개 및 랜딩 페이지.
 * ELO 레이팅 기반 동호회 관리 서비스의 주요 기능을 소개하고 로그인/회원가입으로 안내한다.
 */
export default function HomePage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold text-foreground">ClubRank</span>
          </div>
          <div className="flex gap-3">
            <Link href="/login" className={cn(buttonVariants({ variant: "ghost" }))}>
              로그인
            </Link>
            <Link href="/signup" className={cn(buttonVariants({ variant: "default" }))}>
              시작하기
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-20">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-1.5 rounded-full text-sm font-medium border border-primary/20">
            <Zap className="h-3.5 w-3.5" />
            ELO 레이팅 기반 자동 매칭
          </div>
          <h1 className="text-5xl font-bold tracking-tight">
            동호회 게임을<br />
            <span className="text-primary">스마트하게</span> 관리하세요
          </h1>
          <p className="text-lg text-muted-foreground">
            배드민턴, 스타크래프트 등 동호회 게임의 레이팅을 자동으로 산정하고
            <br />공정한 자동 매칭 시스템으로 더 재미있는 경기를 즐기세요
          </p>
          <div className="flex gap-4 justify-center">
            <Link href="/signup" className={cn(buttonVariants({ size: "lg" }))}>
              클럽 만들기
            </Link>
            <Link href="/join" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
              클럽 참가하기
            </Link>
          </div>
        </div>

        {/* Features */}
        <div className="max-w-4xl mx-auto mt-24 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: BarChart2,
              title: "ELO 레이팅",
              desc: "스코어와 상대 레이팅에 따라 공정하게 점수가 산정됩니다",
            },
            {
              icon: Zap,
              title: "자동 매칭",
              desc: "레이팅 기반으로 균형잡힌 팀을 자동으로 구성합니다",
            },
            {
              icon: Users,
              title: "권한 관리",
              desc: "관리자, 참여자, 관전자로 역할을 나눠 클럽을 운영하세요",
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="bg-card border border-border rounded-xl p-6 space-y-3">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <Icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-semibold text-foreground">{title}</h3>
              <p className="text-sm text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t border-border px-6 py-6 text-center text-sm text-muted-foreground">
        © 2024 ClubRank. All rights reserved.
      </footer>
    </div>
  );
}
