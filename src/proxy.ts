import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

/**
 * Next.js 16 Proxy 함수 (구 middleware)
 * 모든 요청에 대해 Supabase 세션을 갱신합니다.
 * @param request - 들어오는 HTTP 요청
 * @returns 세션 쿠키가 갱신된 응답
 */
export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
