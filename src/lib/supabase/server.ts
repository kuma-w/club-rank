import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/**
 * 서버 컴포넌트 및 서버 액션용 Supabase 클라이언트를 생성합니다.
 * Next.js의 cookies() API를 통해 쿠키를 읽고 쓰며 세션을 유지합니다.
 * Server Component에서 setAll 호출 시 발생하는 오류는 무시됩니다.
 * @returns Supabase 서버 클라이언트 인스턴스
 */
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        /**
         * 현재 요청의 모든 쿠키를 반환합니다.
         * @returns 쿠키 이름-값 쌍 배열
         */
        getAll() {
          return cookieStore.getAll()
        },
        /**
         * 응답에 쿠키를 설정합니다.
         * Server Component에서는 쿠키 설정이 불가하여 오류를 무시합니다.
         * @param cookiesToSet - 설정할 쿠키 배열
         */
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server Component에서 호출 시 무시
          }
        },
      },
    }
  )
}
