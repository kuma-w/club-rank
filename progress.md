# 진행 상황

## 완료된 작업

### Supabase 셋팅 (2026-04-09)
- `supabase init` + `supabase link` (club-rank 프로젝트 연결)
- 마이그레이션 적용 및 TypeScript 타입 생성

### 멤버 역할 4단계 + 가입 요청 시스템 (2026-04-09)

#### DB 변경 (`20260409000001_roles_and_join_requests.sql`)
- 역할 변경: `admin→owner`, `participant→staff`, `spectator→member`, 신규 `guest`
- `members.user_id` nullable (게스트는 계정 없음)
- `join_requests` 테이블 추가: `club_id`, `user_id`, `nickname`, `status(pending/approved/rejected)`, `guest_member_id`
- RLS 정책 전면 업데이트 (owner/staff 기반)

#### 역할 권한
| 역할 | 경기 기록 | 역할 변경 | 가입 승인 | 게스트 추가 | 설정 접근 |
|------|-----------|-----------|-----------|-------------|-----------|
| 클럽장(owner) | ✓ | ✓ | ✓ | ✓ | ✓ |
| 운영진(staff) | ✓ | - | ✓ | ✓ | ✓ |
| 모임원(member) | ✓ | - | - | - | - |
| 게스트(guest) | - | - | - | - | - |

#### 파일 변경
- `src/types/index.ts`: MemberRole 4단계, JoinRequest 인터페이스, ROLE_LABELS 상수
- `src/app/clubs/new/page.tsx`: 생성자 역할 `owner`
- `src/app/join/page.tsx`: 자동 가입 → 가입 요청 제출
- `src/app/club/[code]/page.tsx`: 역할 배지, isManager/canRecord 조건 업데이트
- `src/app/dashboard/page.tsx`: ROLE_LABELS 적용
- `src/app/club/[code]/settings/page.tsx`: 가입 요청 승인/거절 + 게스트 관리 + 역할 조정

## 다음 작업
- 미정
