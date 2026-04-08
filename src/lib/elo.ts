/** 기본 K 팩터 (경기 수 30 이상, 레이팅 2300 미만인 플레이어에 적용) */
const DEFAULT_K = 32

/** 신규 플레이어의 초기 ELO 레이팅 */
const INITIAL_RATING = 1000

/**
 * 두 레이팅 간의 예상 승률을 계산합니다.
 * ELO 공식: 1 / (1 + 10^((ratingB - ratingA) / 400))
 * @param ratingA - 플레이어 A의 레이팅
 * @param ratingB - 플레이어 B의 레이팅
 * @returns 0~1 사이의 예상 승률
 */
export function calculateExpectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400))
}

/**
 * 팀 전체의 평균 레이팅을 계산합니다.
 * @param ratings - 팀 멤버들의 레이팅 배열
 * @returns 팀 평균 레이팅
 */
export function calculateTeamRating(ratings: number[]): number {
  return ratings.reduce((sum, r) => sum + r, 0) / ratings.length
}

/**
 * 플레이어의 레이팅과 경기 수에 따른 K 팩터를 반환합니다.
 * - 30경기 미만: 40 (신규 플레이어 보정)
 * - 레이팅 2300 미만: 32 (기본값)
 * - 레이팅 2300 이상: 16 (고레이팅 안정화)
 * @param rating - 현재 레이팅
 * @param gamesPlayed - 누적 경기 수
 * @returns K 팩터 값
 */
export function getKFactor(rating: number, gamesPlayed: number): number {
  if (gamesPlayed < 30) return 40
  if (rating < 2300) return DEFAULT_K
  return 16
}

/**
 * 점수 차이에 따른 ELO 변화량 보정 배율을 반환합니다.
 * 큰 점수 차이일수록 레이팅 변화가 커집니다.
 * @param score1 - 팀1 점수
 * @param score2 - 팀2 점수
 * @returns 1.0~1.3 사이의 보정 배율
 */
export function calculateScoreMultiplier(score1: number, score2: number): number {
  const diff = Math.abs(score1 - score2)
  if (diff === 0) return 1
  if (diff <= 3) return 1.1
  if (diff <= 7) return 1.2
  return 1.3
}

/** 경기 후 ELO 계산 결과 */
export interface EloResult {
  /** 팀1의 ELO 변화량 (양수: 획득, 음수: 손실) */
  team1Delta: number
  /** 팀2의 ELO 변화량 (양수: 획득, 음수: 손실) */
  team2Delta: number
  /** 팀1 각 멤버의 새로운 레이팅 배열 */
  team1NewRatings: number[]
  /** 팀2 각 멤버의 새로운 레이팅 배열 */
  team2NewRatings: number[]
}

/**
 * 팀 경기의 ELO 변화량을 계산합니다.
 * 팀 평균 레이팅을 기준으로 예상 승률을 산정하고,
 * 점수 차이 보정을 적용하여 최종 레이팅 변화를 반환합니다.
 * @param team1Ratings - 팀1 멤버들의 현재 레이팅 배열
 * @param team2Ratings - 팀2 멤버들의 현재 레이팅 배열
 * @param score1 - 팀1 최종 점수
 * @param score2 - 팀2 최종 점수
 * @param gamesPlayed - 각 플레이어의 누적 경기 수 배열 (현재 미사용, 향후 K 팩터 개인화에 활용)
 * @returns 각 팀의 ELO 변화량과 갱신된 레이팅
 */
export function calculateMatchElo(
  team1Ratings: number[],
  team2Ratings: number[],
  score1: number,
  score2: number,
  gamesPlayed: number[] = []
): EloResult {
  const team1Avg = calculateTeamRating(team1Ratings)
  const team2Avg = calculateTeamRating(team2Ratings)

  const expected1 = calculateExpectedScore(team1Avg, team2Avg)
  const expected2 = 1 - expected1

  const actual1 = score1 > score2 ? 1 : score1 === score2 ? 0.5 : 0
  const actual2 = 1 - actual1

  const multiplier = calculateScoreMultiplier(score1, score2)

  const team1Delta = Math.round(DEFAULT_K * multiplier * (actual1 - expected1))
  const team2Delta = Math.round(DEFAULT_K * multiplier * (actual2 - expected2))

  return {
    team1Delta,
    team2Delta,
    team1NewRatings: team1Ratings.map(r => r + team1Delta),
    team2NewRatings: team2Ratings.map(r => r + team2Delta),
  }
}

export { INITIAL_RATING }
