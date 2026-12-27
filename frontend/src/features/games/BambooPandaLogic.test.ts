import { describe, expect, it } from 'vitest'
import { bambooFallSeconds, bambooRoundSeconds, createBambooRound, resolveBambooCatch, scoreBambooCatch, type BambooCard } from './BambooPandaLogic'

const cards: BambooCard[] = Array.from({ length: 6 }, (_, index) => ({ id: `${index}`, word: `語${index}`, furigana: `ご${index}`, meaning_vi: `nghĩa ${index}` }))

describe('bamboo panda game rules', () => {
  it('keeps each three-question tier steady, then ramps speed up to a safe floor', () => {
    expect([1, 2, 3].map(bambooFallSeconds)).toEqual([5, 5, 5])
    expect(bambooFallSeconds(4)).toBeCloseTo(4.802, 3)
    expect(bambooFallSeconds(6)).toBeCloseTo(4.802, 3)
    expect(bambooFallSeconds(19)).toBeCloseTo(3.272, 3)
    expect(bambooFallSeconds(31)).toBeCloseTo(1.8, 3)
    const times = Array.from({ length: 150 }, (_, index) => bambooFallSeconds(index + 1))
    expect(times.every((time, index) => index === 0 || time <= times[index - 1])).toBe(true)
    expect(Math.min(...times)).toBeGreaterThanOrEqual(1.8)
    expect(bambooRoundSeconds(12)).toBe(bambooFallSeconds(11))
    expect(bambooRoundSeconds(24)).toBe(bambooFallSeconds(23))
    expect(bambooRoundSeconds(36)).toBe(bambooFallSeconds(35))
  })
  it('creates one answer and two distinct distractors', () => {
    const round = createBambooRound(cards, 1, () => .5)!
    expect(round.cards).toHaveLength(3)
    expect(round.cards.filter((card) => card.id === round.answer.id)).toHaveLength(1)
  })
  it('scores correct catches, wrong catches and missed answers', () => {
    const round = createBambooRound(cards, 1, () => .5)!
    const answerLane = round.cards.findIndex((card) => card.id === round.answer.id) as 0 | 1 | 2
    const wrongLane = ((answerLane + 1) % 3) as 0 | 1 | 2
    expect(resolveBambooCatch(round, answerLane, answerLane)).toBe('correct')
    expect(scoreBambooCatch('correct', 2, false)).toEqual({ points: 14, combo: 3, heartsLost: 0 })
    expect(resolveBambooCatch(round, wrongLane, wrongLane)).toBe('wrong')
    expect(scoreBambooCatch('wrong', 2, false)).toEqual({ points: 0, combo: 0, heartsLost: 1 })
    expect(scoreBambooCatch('missed', 2, false).heartsLost).toBe(1)
    expect(scoreBambooCatch('empty', 2, false)).toEqual({ points: 0, combo: 2, heartsLost: 0 })
  })
})
