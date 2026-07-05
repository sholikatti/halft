import {
  BANNED_TERMS,
  containsBannedTerm,
  effortDivergenceExplanation,
  painSignalExplanation,
} from '../../src/services/adaptive/adaptive-adjustment-service'

// SC-005: 100% of pain-signal (and effort-divergence) explanations must avoid
// diagnostic/clinical language. This is only a guarantee because the copy is
// built from hardcoded templates (research.md Decision 1), never an LLM — so
// this test exercises the templates directly across a range of inputs.
describe('adaptive-adjustment explanation templates — banned-term guarantee', () => {
  it('containsBannedTerm detects each banned term (sanity check of the helper itself)', () => {
    for (const term of BANNED_TERMS) {
      expect(containsBannedTerm(`This looks like ${term} to me.`)).toBe(true)
      expect(containsBannedTerm(term.toUpperCase())).toBe(true)
    }
  })

  it('containsBannedTerm returns false for ordinary encouraging copy', () => {
    expect(containsBannedTerm('Great job easing into this week!')).toBe(false)
  })

  it('effortDivergenceExplanation never contains a banned term across a range of values', () => {
    const samples: Array<[number, number]> = [
      [32, 29],
      [10, 9],
      [45.5, 41],
      [8, 8],
    ]
    for (const [before, after] of samples) {
      const explanation = effortDivergenceExplanation(before, after)
      expect(containsBannedTerm(explanation)).toBe(false)
      expect(explanation).toContain(String(before))
      expect(explanation).toContain(String(after))
    }
  })

  it('painSignalExplanation (session converted) never contains a banned term or names an injury', () => {
    const titles = ['Tempo Run', 'Interval Run', 'Fartlek Run']
    for (const title of titles) {
      const explanation = painSignalExplanation(title)
      expect(containsBannedTerm(explanation)).toBe(false)
      expect(explanation.toLowerCase()).not.toMatch(/diagnos|injury is|you have a/)
      expect(explanation).toContain('professional')
    }
  })

  it('painSignalExplanation (no session to convert) never contains a banned term', () => {
    const explanation = painSignalExplanation(null)
    expect(containsBannedTerm(explanation)).toBe(false)
    expect(explanation).toContain('professional')
  })
})
