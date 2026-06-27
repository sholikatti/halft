import { determineStrengthSessions } from '../../src/services/plan-generator/strength'

describe('determineStrengthSessions', () => {
  it('returns 0 for all weeks when user strength trains 2+ days/week', () => {
    const schedule = determineStrengthSessions({
      experienceLevel: 'NEVER',
      availableDaysPerWeek: 4,
      strengthTrains: true,
      strengthDaysPerWeek: 3,
    })
    expect(schedule.every((n) => n === 0)).toBe(true)
  })

  it('returns 0 for all weeks when user strength trains exactly 2 days/week', () => {
    const schedule = determineStrengthSessions({
      experienceLevel: 'NEVER',
      availableDaysPerWeek: 4,
      strengthTrains: true,
      strengthDaysPerWeek: 2,
    })
    expect(schedule.every((n) => n === 0)).toBe(true)
  })

  it('returns 1 for all weeks when user occasionally strength trains (<2 days/week)', () => {
    const schedule = determineStrengthSessions({
      experienceLevel: 'OCCASIONALLY',
      availableDaysPerWeek: 4,
      strengthTrains: true,
      strengthDaysPerWeek: 1,
    })
    expect(schedule.every((n) => n === 1)).toBe(true)
  })

  it('returns 2 for weeks 1–8 when user does not strength train', () => {
    const schedule = determineStrengthSessions({
      experienceLevel: 'NEVER',
      availableDaysPerWeek: 4,
      strengthTrains: false,
      strengthDaysPerWeek: null,
    })
    expect(schedule.slice(0, 8).every((n) => n === 2)).toBe(true)
  })

  it('returns 1 for weeks 9+ when user does not strength train', () => {
    const schedule = determineStrengthSessions({
      experienceLevel: 'NEVER',
      availableDaysPerWeek: 4,
      strengthTrains: false,
      strengthDaysPerWeek: null,
    })
    expect(schedule.slice(8, 20).every((n) => n === 1)).toBe(true)
  })
})
