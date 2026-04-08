import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Supabase 인증 세션을 갱신하고 쿠키를 동기화합니다.
 * proxy.ts에서 호출되며, 요청/응답 쿠키를 양방향으로 전파합니다.
 * @param request - 들어오는 Next.js 요청 객체
 * @returns 갱신된 세션 쿠키가 포함된 NextResponse
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        /**
         * 요청 쿠키를 모두 반환합니다.
         * @returns 요청에 포함된 쿠키 배열
         */
        getAll() {
          return request.cookies.getAll()
        },
        /**
         * 요청과 응답 양쪽에 쿠키를 설정합니다.
         * Next.js의 쿠키 전파 메커니즘에 맞게 두 단계로 처리합니다.
         * @param cookiesToSet - 설정할 쿠키 배열
         */
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  await supabase.auth.getUser()

  return supabaseResponse
}
