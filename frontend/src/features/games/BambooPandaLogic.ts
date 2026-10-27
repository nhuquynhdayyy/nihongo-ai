export type BambooCard = { id: string; word: string; furigana?: string; meaning_vi?: string }
export type BambooCardType = 'vocabulary' | 'kana'
export type BambooLane = 0 | 1 | 2
export type BambooRound = { answer: BambooCard; cards: BambooCard[]; golden: boolean; reverse: boolean; cardType: BambooCardType }
export type BambooOutcome = 'correct' | 'wrong' | 'missed' | 'empty'

export function distinctBambooItems<T extends BambooCard>(items: T[]): T[] {
  return items.filter((item, index) => items.findIndex((other) => other.word === item.word || other.furigana === item.furigana) === index)
}

export function bambooFallSeconds(question: number) {
  const speedStep = bambooSpeedTier(question)
  // Ease in for the first few questions, then ramp pressure more quickly.
  return Math.max(1.8, 5 - speedStep * 0.18 - speedStep ** 2 * 0.018)
}
export function bambooSpeedTier(question: number) { return Math.floor((question - 1) / 3) }
export function bambooRoundSeconds(round: number) {
  return isGoldenRound(round) ? bambooFallSeconds(round - 1) : bambooFallSeconds(round)
}
export function bambooLaneDelay(round: number, lane: BambooLane) { return round < 5 ? 0 : lane * 0.3 }
export function bambooRestSeconds(round: number) { return Math.max(0.6, 1.2 - (round - 1) * 0.055) }
export function isGoldenRound(question: number) { return question % 12 === 0 }

export function createBambooRound<T extends BambooCard>(items: T[], round: number, random = Math.random, cardType: BambooCardType = 'vocabulary'): BambooRound | null {
  const pool = distinctBambooItems(items)
  if (pool.length < 4) return null
  const answer = pool[Math.floor(random() * pool.length)]
  const distractors = pool.filter((item) => item.word !== answer.word && item.furigana !== answer.furigana)
  const shuffled = [...distractors].sort(() => random() - 0.5).slice(0, 2)
  const cards = [...shuffled, answer].sort(() => random() - 0.5)
  const golden = isGoldenRound(round)
  return { answer, cards, golden, reverse: golden, cardType }
}

export function resolveBambooCatch(round: BambooRound, lane: BambooLane, pandaLane: BambooLane) {
  const caught = round.cards[lane]
  if (!caught) return 'empty' as BambooOutcome
  if (caught.id === round.answer.id) return 'correct' as BambooOutcome
  return lane === pandaLane ? 'wrong' as BambooOutcome : 'empty' as BambooOutcome
}

export function scoreBambooCatch(outcome: BambooOutcome, combo: number, golden: boolean) {
  if (outcome === 'empty') return { points: 0, combo, heartsLost: 0 }
  if (outcome !== 'correct') return { points: 0, combo: 0, heartsLost: outcome === 'wrong' || outcome === 'missed' ? 1 : 0 }
  return { points: (10 + combo * 2) * (golden ? 2 : 1), combo: combo + 1, heartsLost: 0 }
}
